import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { resolve, sep } from 'node:path'
import { env } from '../../env'
import type { Context, Lists } from '../../generated/keystone/types'
import {
  type IllustrationDraft,
  type IllustrationViewport,
  illustrationDraftSchema,
  illustrationViewports,
} from '../../lib/contracts/illustration'
import { fetchFigmaImages } from '../../lib/figma'

const storageRoot = () => resolve(env.STORAGE_PATH)

const storagePath = (relative: string) => {
  const root = storageRoot()
  const path = resolve(root, relative)
  if (path !== root && !path.startsWith(`${root}${sep}`)) {
    throw new Error('Illustration path escapes storage')
  }
  return path
}

const draftRoot = () => resolve(storageRoot(), '..', 'illustration-drafts')

const storageBaseUrl = () => {
  const baseUrl = new URL(env.STORAGE_BASE_URL)
  baseUrl.pathname = `${baseUrl.pathname.replace(/\/+$/, '')}/`
  return baseUrl
}

const filledViewports = (
  item: Pick<Lists.Illustration.Item, IllustrationViewport>,
) =>
  illustrationViewports.flatMap((viewport) => {
    const url = item[viewport].trim()
    return url ? [{ viewport, url }] : []
  })

const viewportSnapshot = (
  item: Pick<
    Lists.Illustration.Item,
    IllustrationViewport | 'storyId' | 'slug'
  >,
  storySlug: string,
) =>
  JSON.stringify({
    storyId: item.storyId,
    slug: item.slug,
    storySlug,
    viewports: filledViewports(item),
  })

export const illustrationDraftFile = (id: string, viewport: string) => {
  if (!/^[a-z0-9]+$/i.test(id)) return null
  if (!illustrationViewports.some((name) => name === viewport)) return null
  const root = draftRoot()
  const path = resolve(root, id, `${viewport}.png`)
  if (!path.startsWith(`${root}${sep}`)) return null
  return path
}

export const removeIllustrationFiles = async (item: {
  id: string
  publishedDirectory?: string | null
}) => {
  await rm(resolve(draftRoot(), item.id), { recursive: true, force: true })
  if (!item.publishedDirectory) return
  await rm(storagePath(item.publishedDirectory), {
    recursive: true,
    force: true,
  })
}

export const getIllustrationDraftPreviews = async (
  context: Context,
  illustrationId: string,
) => {
  const item = await context.sudo().db.Illustration.findOne({
    where: { id: illustrationId },
  })
  if (!item) return null

  const draft = illustrationDraftSchema.parse(item.draft ?? {})
  const origin = new URL(env.STORAGE_BASE_URL).origin

  return illustrationViewports.flatMap((viewport) => {
    const entry = draft[viewport]
    if (!entry) return []
    const url = new URL(
      `/illustration-drafts/${item.id}/${viewport}.png`,
      origin,
    )
    url.searchParams.set('t', entry.fetchedAt)
    return [
      {
        viewport,
        url: url.href,
        fetchedAt: entry.fetchedAt,
        ...(entry.error ? { error: entry.error } : {}),
      },
    ]
  })
}

export const getIllustrationPublication = async (
  context: Context,
  illustrationId: string,
) => {
  const item = await context.sudo().db.Illustration.findOne({
    where: { id: illustrationId },
  })
  if (!item?.publishedAt || !item.publishedDirectory) return null

  let names: string[]
  try {
    names = await readdir(storagePath(item.publishedDirectory))
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === 'ENOENT'
    ) {
      return { urls: [] }
    }
    throw error
  }

  const baseUrl = storageBaseUrl()
  return {
    urls: names
      .filter((name) =>
        illustrationViewports.some(
          (viewport) =>
            name === `${viewport}.png` || name === `${viewport}.svg`,
        ),
      )
      .sort()
      .map((name) => ({
        name,
        url: new URL(`${item.publishedDirectory}/${name}`, baseUrl).href,
      })),
  }
}

const publishes = new Map<string, Promise<unknown>>()

export const refreshIllustrationDrafts = async (
  context: Context,
  illustrationId: string,
  onFailure: 'throw' | 'record' = 'throw',
) => {
  const sudoContext = context.sudo()
  const item = await sudoContext.db.Illustration.findOne({
    where: { id: illustrationId },
  })
  if (!item) throw new Error('Illustration is required')

  const viewports = filledViewports(item)
  if (viewports.length === 0) {
    throw new Error('At least one viewport Figma URL is required')
  }

  const previous = illustrationDraftSchema.parse(item.draft ?? {})
  const fetchedAt = new Date().toISOString()
  const draft: IllustrationDraft = {}
  for (const { viewport } of viewports) {
    const entry = previous[viewport]
    if (entry && !entry.error) draft[viewport] = entry
  }

  try {
    const images = await fetchFigmaImages({
      format: 'png',
      scale: 2,
      nodes: viewports.map(({ viewport, url }) => ({
        key: viewport,
        url,
      })),
    })

    await mkdir(resolve(draftRoot(), item.id), { recursive: true })
    await Promise.all(
      viewports.map(async ({ viewport }) => {
        const buffer = images.get(viewport)
        const file = illustrationDraftFile(item.id, viewport)
        if (!buffer || !file) {
          draft[viewport] = {
            fetchedAt,
            error: `No image returned for ${viewport}`,
          }
          return
        }
        await writeFile(file, buffer)
        draft[viewport] = { fetchedAt }
      }),
    )
  } catch (error) {
    if (onFailure === 'throw') throw error
    const message = error instanceof Error ? error.message : String(error)
    for (const { viewport } of viewports) {
      draft[viewport] = { fetchedAt, error: message }
    }
  }

  return sudoContext.db.Illustration.updateOne({
    where: { id: illustrationId },
    data: { draft },
  })
}

const publishIllustrationOnce = async (
  context: Context,
  illustrationId: string,
) => {
  const sudoContext = context.sudo()
  const item = await sudoContext.db.Illustration.findOne({
    where: { id: illustrationId },
  })
  if (!item?.storyId) throw new Error('Illustration and Story are required')

  const story = await sudoContext.db.Story.findOne({
    where: { id: item.storyId },
  })
  if (!story) throw new Error('Illustration and Story are required')

  const viewports = filledViewports(item)
  if (viewports.length === 0) {
    throw new Error('At least one viewport Figma URL is required')
  }

  const duplicates = await sudoContext.db.Illustration.findMany({
    where: {
      story: { id: { equals: item.storyId } },
      slug: { equals: item.slug },
      id: { not: { equals: item.id } },
    },
    take: 1,
  })
  if (duplicates.length > 0) {
    throw new Error('Slug must be unique within the story')
  }

  const snapshot = viewportSnapshot(item, story.slug)
  const relativeDirectory = `stories/${story.slug}/illustrations/${item.slug}`
  const nodes = viewports.map(({ viewport, url }) => ({
    key: viewport,
    url,
  }))

  const [pngImages, svgImages] = await Promise.all([
    fetchFigmaImages({ format: 'png', scale: 2, nodes }),
    fetchFigmaImages({ format: 'svg', nodes }),
  ])

  const current = await sudoContext.db.Illustration.findOne({
    where: { id: illustrationId },
  })
  const currentStory = current?.storyId
    ? await sudoContext.db.Story.findOne({ where: { id: current.storyId } })
    : null
  if (
    !current ||
    !currentStory ||
    viewportSnapshot(current, currentStory.slug) !== snapshot
  ) {
    throw new Error('Illustration changed while publishing. Publish again.')
  }

  const missing = viewports.filter(
    ({ viewport }) => !pngImages.get(viewport) || !svgImages.get(viewport),
  )
  if (missing.length > 0) {
    throw new Error(
      `Could not publish viewports: ${missing.map(({ viewport }) => viewport).join(', ')}`,
    )
  }

  const directory = storagePath(relativeDirectory)
  await mkdir(directory, { recursive: true })
  await Promise.all(
    viewports.flatMap(({ viewport }) => {
      const png = pngImages.get(viewport)
      const svg = svgImages.get(viewport)
      if (!png || !svg) return []
      return [
        writeFile(resolve(directory, `${viewport}.png`), png),
        writeFile(resolve(directory, `${viewport}.svg`), svg),
      ]
    }),
  )
  await Promise.all(
    illustrationViewports
      .filter(
        (viewport) => !viewports.some((filled) => filled.viewport === viewport),
      )
      .flatMap((viewport) =>
        (['png', 'svg'] as const).map((extension) =>
          rm(resolve(directory, `${viewport}.${extension}`), { force: true }),
        ),
      ),
  )

  const previousDirectory = current.publishedDirectory
  if (previousDirectory && previousDirectory !== relativeDirectory) {
    await rm(storagePath(previousDirectory), { recursive: true, force: true })
  }

  return sudoContext.db.Illustration.updateOne({
    where: { id: illustrationId },
    data: {
      publishedAt: new Date(),
      publishedDirectory: relativeDirectory,
    },
  })
}

export const publishIllustration = (
  context: Context,
  illustrationId: string,
) => {
  const previous = publishes.get(illustrationId) ?? Promise.resolve()
  const run = previous.then(
    () => publishIllustrationOnce(context, illustrationId),
    () => publishIllustrationOnce(context, illustrationId),
  )
  publishes.set(illustrationId, run)
  return run.finally(() => {
    if (publishes.get(illustrationId) === run) publishes.delete(illustrationId)
  })
}
