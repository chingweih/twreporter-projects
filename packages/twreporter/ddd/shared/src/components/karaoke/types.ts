import { z } from 'zod'
import { editorField } from '../../utils/graphic/config-schema.ts'
import { fontUrl, type FontKey } from '../../utils/text/fonts.ts'
import { shellConfigFields } from '../layout/config.ts'

const captionsSchema = z.array(
  z.object({
    start: z.number(),
    end: z.number(),
    text: editorField(z.string(), { widget: 'textarea' }),
  }),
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
    centerAlternativeCaptions: z.boolean().optional(),
    wide: z.boolean().optional(),
    theme: shellConfigFields.theme,
  }),
}

export type Captions = z.infer<typeof captionsSchema>
export type KaraokeConfig = z.infer<typeof karaokeConfig.configSchema>
