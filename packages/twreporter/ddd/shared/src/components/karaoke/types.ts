import { z } from 'zod'
import { fontUrl, type FontKey } from '../../utils/fonts.ts'
import { shellConfigFields } from '../shared/types.ts'

const captionsSchema = z.array(
  z.object({ start: z.number(), end: z.number(), text: z.string() }),
)

// SAFETY: fontUrl is a const object literal, so its keys are exactly FontKey.
const fontSchema = z.enum(Object.keys(fontUrl) as [FontKey, ...FontKey[]])

export const karaokeConfig = {
  version: 1,
  configSchema: z.object({
    audioUrl: z.string().min(1),
    intro: z.string().optional(),
    captions: captionsSchema,
    font: fontSchema.optional(),
    /** SVG path `d` strings, one per line in reading order. Each spans the full width, and the captions wrap from one to the next. */
    textPaths: z.array(z.string().min(1)).optional(),
    backgroundImageUrl: z.string().min(1).optional(),
    alternativeCaptions: z
      .array(z.object({ captions: captionsSchema }))
      .optional(),
    alternativeFont: fontSchema.optional(),
    /** Up to 1200px wide instead of 850px. */
    wide: z.boolean().optional(),
    theme: shellConfigFields.theme,
  }),
}

/** Caption times in seconds. Include spaces and line breaks in the text. */
export type Captions = z.infer<typeof captionsSchema>
export type KaraokeConfig = z.infer<typeof karaokeConfig.configSchema>
