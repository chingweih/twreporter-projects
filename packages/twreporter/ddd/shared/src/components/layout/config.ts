import { z } from 'zod'
import { theme } from '../../../config/theme.ts'

export const colorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .meta({ title: '顏色', 'ui:widget': 'color' })

export type Color = z.infer<typeof colorSchema>

export const themeConfigSchema = z
  .object({
    background: colorSchema
      .optional()
      .meta({ title: '背景色', default: theme.background }),
    backgroundHover: colorSchema
      .optional()
      .meta({ title: '懸停底色', default: theme.backgroundHover }),
    textPrimary: colorSchema
      .optional()
      .meta({ title: '主要文字', default: theme.textPrimary }),
    textSecondary: colorSchema
      .optional()
      .meta({ title: '次要文字', default: theme.textSecondary }),
    textMuted: colorSchema
      .optional()
      .meta({ title: '淡化文字', default: theme.textMuted }),
    textSubtle: colorSchema
      .optional()
      .meta({ title: '微弱文字', default: theme.textSubtle }),
    textError: colorSchema
      .optional()
      .meta({ title: '錯誤文字', default: theme.textError }),
  })
  .meta({ title: '配色' })

export type ThemeConfig = z.infer<typeof themeConfigSchema>

export const shellConfigFields = {
  title: z.string().meta({ title: '標題', 'ui:widget': 'textarea' }),
  subtitle: z
    .string()
    .optional()
    .meta({ title: '副標題', 'ui:widget': 'textarea' }),
  footnotes: z
    .array(z.string().meta({ title: '註解', 'ui:widget': 'textarea' }))
    .meta({ title: '註解與資料來源' }),
  wide: z.boolean().meta({ title: '使用寬版版面' }),
  backdrop: z.boolean().meta({ title: '顯示底色' }),
  ratio: z.number().positive().optional().meta({
    title: '固定長寬比（寬 ÷ 高）',
    description: '以 700px 寬排版，再縮放至可用寬度。留空則使用響應式版面。',
  }),
  theme: themeConfigSchema.optional(),
}

export const shellConfigSchema = z.object({
  ...shellConfigFields,
  title: shellConfigFields.title.default(''),
  footnotes: shellConfigFields.footnotes.default([]),
  wide: shellConfigFields.wide.default(false),
  backdrop: shellConfigFields.backdrop.default(true),
})

export function createShellConfigSchema(
  defaults: z.infer<typeof shellConfigSchema>,
) {
  return z.object({
    ...shellConfigFields,
    title: shellConfigFields.title.default(defaults.title),
    subtitle:
      defaults.subtitle === undefined
        ? shellConfigFields.subtitle
        : shellConfigFields.subtitle.default(defaults.subtitle).optional(),
    footnotes: shellConfigFields.footnotes.default(defaults.footnotes),
    wide: shellConfigFields.wide.default(defaults.wide),
    backdrop: shellConfigFields.backdrop.default(defaults.backdrop),
    ratio:
      defaults.ratio === undefined
        ? shellConfigFields.ratio
        : shellConfigFields.ratio.default(defaults.ratio),
    theme:
      defaults.theme === undefined
        ? shellConfigFields.theme
        : shellConfigFields.theme.default(defaults.theme),
  })
}
