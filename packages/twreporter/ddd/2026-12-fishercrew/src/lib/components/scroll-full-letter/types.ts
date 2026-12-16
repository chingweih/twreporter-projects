import { z } from 'zod'

export const DEFAULT_HIGHLIGHT_HEIGHT = 14.25

const translationSchema = z
  .object({
    y: z.number().min(0).max(100).meta({
      title: '標記起點（%）',
      description: '從信紙頂端往下量，填入占信紙高度的百分比。',
    }),
    height: z.number().positive().max(100).optional().meta({
      title: '標記高度（%）',
      description: '標記範圍占信紙高度的百分比。',
    }),
    content: z.string().meta({ title: '翻譯', 'ui:widget': 'textarea' }),
  })
  .meta({ 'ui:order': ['y', 'height', 'content'] })

const pageSchema = z
  .object({
    src: z.url().meta({ title: '頁面圖片 URL' }),
    translations: z.array(translationSchema).meta({
      title: '翻譯',
      description: '依閱讀順序排列，每則翻譯是一個捲動步驟。',
      'ui:options': { collapsible: true, titleKey: 'content' },
    }),
  })
  .meta({ 'ui:order': ['src', 'translations'] })

const letterSchema = z
  .object({
    title: z.string().meta({ title: '標題' }),
    description: z.string().meta({ title: '說明' }),
    pages: z
      .array(pageSchema)
      .min(1)
      .meta({
        title: '頁面',
        'ui:options': { collapsible: true, titleKey: 'src' },
      }),
  })
  .meta({ 'ui:order': ['title', 'description', 'pages'] })

export const scrollFullLetterConfigSchema = z
  .object({
    background: z
      .url()
      .meta({ title: '背景紋理 URL', description: '只在桌機載入。' }),
    letters: z
      .array(letterSchema)
      .min(1)
      .meta({
        title: '信件',
        description: '所有頁面依序疊成一疊。',
        'ui:options': { collapsible: true, titleKey: 'title' },
      }),
  })
  .meta({ title: '全版信件', 'ui:order': ['background', 'letters'] })

export type ScrollFullLetterConfig = z.infer<
  typeof scrollFullLetterConfigSchema
>

export function getLetterStack(config: ScrollFullLetterConfig) {
  const pages = config.letters.flatMap((letter) =>
    letter.pages.map((page) => ({ ...page, letter })),
  )
  const steps = pages.flatMap(({ translations, letter }, pageIndex) => {
    // A page without translations still gets one turn in the stack.
    const entries = translations.length ? translations : [undefined]
    return entries.map((translation) => ({ pageIndex, letter, translation }))
  })
  return { pages, steps }
}
