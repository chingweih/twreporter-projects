import { z } from 'zod'

export const pathSegmentPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const graphSourceSchema = z.object({
  id: z.string(),
  data: z.string(),
})

export const graphSourcesValueSchema = z.array(graphSourceSchema)

export const graphPublishedFilesSchema = z.object({
  config: z.url(),
  sources: z.array(
    z.object({
      name: z.string(),
      url: z.url(),
    }),
  ),
})

export const graphSourcesSchema = graphSourcesValueSchema
  .refine(
    (sources) => sources.every(({ id }) => pathSegmentPattern.test(id)),
    'Use lowercase words separated by single hyphens for source IDs',
  )
  .refine(
    (sources) => new Set(sources.map(({ id }) => id)).size === sources.length,
    'Source IDs must be unique within a graph',
  )

export type GraphSources = z.infer<typeof graphSourcesValueSchema>
