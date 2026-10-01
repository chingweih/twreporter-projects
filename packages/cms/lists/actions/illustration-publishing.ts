import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { env } from '../../env'
import type { Context } from '../../generated/keystone/types'
import {
  type IllustrationDraft,
  type IllustrationViewport,
  illustrationDraftSchema,
  illustrationViewports,
} from '../../lib/contracts/illustration'
import { fetchFigmaImages } from '../../lib/figma'

const storageBaseUrl = () => {
  const baseUrl = new URL(env.STORAGE_BASE_URL)
  baseUrl.pathname = `${baseUrl.pathname.replace(/\/+$/, '')}/`
  return baseUrl
}

const draftRelativePath = (id: string, viewport: IllustrationViewport) =>
  `illustration-drafts/${id}/${viewport}.png`

const publishedRelativePath = (
  storySlug: string,
  slug: string,
  viewport: IllustrationViewport,
  extension: 'png' | 'svg',
) => `stories/${storySlug}/illustrations/${slug}/${viewport}.${extension}`

const filledViewports = (item: {
  hd: string
  desktop: string
  tablet: string
  mobile: string
}) =>
  illustrationViewports.flatMap((viewport) => {
    const url = item[viewport].trim()
    return url ? [{ viewport, url }] : []
  })

export const getIllustrationDraftPreviews = async (
  context: Context,
  illustrationId: string,
) => {
  const item = await context.sudo().db.Illustration.findOne({
    where: { id: illustrationId },
  })
  if (!item) return null

  const draft = illustrationDraftSchema.parse(item.draft ?? {})
  const baseUrl = storageBaseUrl()

  return illustrationViewports.flatMap((viewport) => {
    const entry = draft[viewport]
    if (!entry) return []
    const url = new URL(draftRelativePath(item.id, viewport), baseUrl)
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
  const sudoContext = context.sudo()
  const item = await sudoContext.db.Illustration.findOne({
    where: { id: illustrationId },
  })
  if (!item?.storyId) return null

  const story = await sudoContext.db.Story.findOne({
    where: { id: item.storyId },
  })
  if (!story) return null

  const viewports = filledViewports(item)
  const baseUrl = storageBaseUrl()
  const relativeDirectory = `stories/${story.slug}/illustrations/${item.slug}`
  const files = viewports.flatMap(({ viewport }) =>
    (['svg', 'png'] as const).map((extension) => ({
      name: `${viewport}.${extension}`,
      url: new URL(
        publishedRelativePath(story.slug, item.slug, viewport, extension),
        baseUrl,
      ).href,
      viewport,
      extension,
    })),
  )

  return {
    item,
    story,
    viewports,
    directory: resolve(env.STORAGE_PATH, relativeDirectory),
    files,
    urls: files.map(({ name, url }) => ({ name, url })),
  }
}

export const refreshIllustrationDrafts = async (
  context: Context,
  illustrationId: string,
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

  const draftDirectory = resolve(
    env.STORAGE_PATH,
    `illustration-drafts/${item.id}`,
  )
  await mkdir(draftDirectory, { recursive: true })

  const draft: IllustrationDraft = {}
  const fetchedAt = new Date().toISOString()

  try {
    const images = await fetchFigmaImages({
      format: 'png',
      scale: 2,
      nodes: viewports.map(({ viewport, url }) => ({
        key: viewport,
        url,
      })),
    })

    await Promise.all(
      viewports.map(async ({ viewport }) => {
        const buffer = images.get(viewport)
        if (!buffer) {
          draft[viewport] = {
            fetchedAt,
            error: `No image returned for ${viewport}`,
          }
          return
        }
        await writeFile(`${draftDirectory}/${viewport}.png`, buffer)
        draft[viewport] = { fetchedAt }
      }),
    )
  } catch (error) {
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

export const publishIllustration = async (
  context: Context,
  illustrationId: string,
) => {
  const publication = await getIllustrationPublication(context, illustrationId)
  if (!publication) throw new Error('Illustration and Story are required')
  if (publication.viewports.length === 0) {
    throw new Error('At least one viewport Figma URL is required')
  }

  await mkdir(publication.directory, { recursive: true })

  const [pngImages, svgImages] = await Promise.all([
    fetchFigmaImages({
      format: 'png',
      scale: 2,
      nodes: publication.viewports.map(({ viewport, url }) => ({
        key: viewport,
        url,
      })),
    }),
    fetchFigmaImages({
      format: 'svg',
      nodes: publication.viewports.map(({ viewport, url }) => ({
        key: viewport,
        url,
      })),
    }),
  ])

  const failures: string[] = []
  await Promise.all(
    publication.viewports.map(async ({ viewport }) => {
      const png = pngImages.get(viewport)
      const svg = svgImages.get(viewport)
      if (!png || !svg) {
        failures.push(viewport)
        return
      }
      await Promise.all([
        writeFile(`${publication.directory}/${viewport}.png`, png),
        writeFile(`${publication.directory}/${viewport}.svg`, svg),
      ])
    }),
  )

  if (failures.length > 0) {
    throw new Error(`Could not publish viewports: ${failures.join(', ')}`)
  }

  await Promise.all(
    illustrationViewports
      .filter(
        (viewport) =>
          !publication.viewports.some((filled) => filled.viewport === viewport),
      )
      .flatMap((viewport) =>
        (['png', 'svg'] as const).map(async (extension) => {
          try {
            await unlink(`${publication.directory}/${viewport}.${extension}`)
          } catch (error) {
            if (
              !(
                error &&
                typeof error === 'object' &&
                'code' in error &&
                error.code === 'ENOENT'
              )
            ) {
              throw error
            }
          }
        }),
      ),
  )

  return context.sudo().db.Illustration.updateOne({
    where: { id: illustrationId },
    data: { publishedAt: new Date() },
  })
}
