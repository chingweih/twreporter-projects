import { z } from 'zod'

export const illustrationViewports = [
  'hd',
  'desktop',
  'tablet',
  'mobile',
] as const

export const illustrationViewportSchema = z.enum(illustrationViewports)

export const illustrationDraftEntrySchema = z.object({
  fetchedAt: z.string(),
  error: z.string().optional(),
})

export const illustrationDraftSchema = z
  .object({
    hd: illustrationDraftEntrySchema.optional(),
    desktop: illustrationDraftEntrySchema.optional(),
    tablet: illustrationDraftEntrySchema.optional(),
    mobile: illustrationDraftEntrySchema.optional(),
  })
  .default({})

export const illustrationPublishedFilesSchema = z.array(
  z.object({
    name: z.string(),
    url: z.url(),
  }),
)

export const illustrationDraftPreviewSchema = z.array(
  z.object({
    viewport: illustrationViewportSchema,
    url: z.string().startsWith('/'),
    fetchedAt: z.string(),
    error: z.string().optional(),
  }),
)

export type IllustrationViewport = z.infer<typeof illustrationViewportSchema>
export type IllustrationDraft = z.infer<typeof illustrationDraftSchema>
