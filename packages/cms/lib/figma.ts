import { z } from 'zod'
import { env } from '../env'

const figmaImagesResponseSchema = z.object({
  err: z.string().nullable().optional(),
  images: z.record(z.string(), z.string().nullable()),
})

export const parseFigmaNodeUrl = (url: string) => {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error(`Invalid Figma URL: ${url}`)
  }

  if (
    parsed.hostname !== 'figma.com' &&
    !parsed.hostname.endsWith('.figma.com')
  ) {
    throw new Error(`Not a Figma URL: ${url}`)
  }

  const match = parsed.pathname.match(
    /^\/(?:design|file)\/([^/]+)(?:\/branch\/([^/]+))?/,
  )
  if (!match?.[1]) {
    throw new Error(`Unsupported Figma URL path: ${url}`)
  }

  const nodeId = parsed.searchParams.get('node-id')
  if (!nodeId) {
    throw new Error(`Figma URL is missing node-id: ${url}`)
  }

  return {
    fileKey: match[2] ?? match[1],
    nodeId: nodeId.replace(/-/g, ':'),
  }
}

export const fetchFigmaImages = async ({
  format,
  nodes,
  scale,
}: {
  format: 'png' | 'svg'
  nodes: ReadonlyArray<{ key: string; url: string }>
  scale?: number
}) => {
  const token = env.FIGMA_ACCESS_TOKEN
  if (!token) throw new Error('FIGMA_ACCESS_TOKEN is not configured')

  const byFile = new Map<
    string,
    Array<{ key: string; nodeId: string; url: string }>
  >()
  for (const node of nodes) {
    const { fileKey, nodeId } = parseFigmaNodeUrl(node.url)
    const group = byFile.get(fileKey) ?? []
    group.push({ key: node.key, nodeId, url: node.url })
    byFile.set(fileKey, group)
  }

  const results = new Map<string, Buffer>()
  for (const [fileKey, group] of byFile) {
    const params = new URLSearchParams({
      ids: [...new Set(group.map(({ nodeId }) => nodeId))].join(','),
      format,
    })
    if (format === 'png' && scale !== undefined) {
      params.set('scale', String(scale))
    }

    const response = await fetch(
      `https://api.figma.com/v1/images/${fileKey}?${params}`,
      {
        headers: { 'X-Figma-Token': token },
        signal: AbortSignal.timeout(30_000),
      },
    )
    if (!response.ok) {
      throw new Error(
        `Figma images API failed (${response.status}): ${await response.text()}`,
      )
    }

    const payload = figmaImagesResponseSchema.parse(await response.json())
    if (payload.err) throw new Error(`Figma images API error: ${payload.err}`)

    await Promise.all(
      group.map(async ({ key, nodeId }) => {
        const imageUrl = payload.images[nodeId]
        if (!imageUrl) {
          throw new Error(`Figma returned no image for node ${nodeId}`)
        }
        const imageResponse = await fetch(imageUrl, {
          signal: AbortSignal.timeout(30_000),
        })
        if (!imageResponse.ok) {
          throw new Error(
            `Failed to download Figma image (${imageResponse.status})`,
          )
        }
        results.set(key, Buffer.from(await imageResponse.arrayBuffer()))
      }),
    )
  }

  return results
}
