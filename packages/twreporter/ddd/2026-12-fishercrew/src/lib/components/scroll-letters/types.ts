import { z } from 'zod'

export const ARTBOARD = { width: 960, height: 1080 }

const letterSchema = z
  .object({
    id: z.string().min(1).meta({ title: '信件 ID' }),
    src: z
      .url()
      .or(z.string().regex(/^\.\/assets\/[\w-]+\.(png|webp)$/))
      .meta({ title: '圖片 URL' }),
    translation: z.url().optional().meta({
      title: '翻譯圖片 URL',
      description: '放大鏡中顯示的圖片，需與原圖同尺寸。未設定時顯示原圖。',
    }),
  })
  .meta({ 'ui:order': ['id', 'src', 'translation'] })

const placementSchema = z
  .object({
    letter: z.string().meta({
      title: '信件 ID',
      'ui:layout': 'two-column',
    }),
    x: z.number().meta({ title: '中心 X', 'ui:layout': 'two-column' }),
    y: z.number().meta({ title: '中心 Y', 'ui:layout': 'two-column' }),
    width: z
      .number()
      .positive()
      .meta({ title: '寬度', 'ui:layout': 'two-column' }),
    rotate: z.number().meta({ title: '旋轉角度', 'ui:layout': 'two-column' }),
  })
  .meta({ 'ui:order': ['letter', 'x', 'y', 'width', 'rotate'] })

const stepSchema = z
  .object({
    id: z.string().min(1).meta({
      title: '步驟 ID',
      description:
        '文章中 <div class="ddd-anchor" data-step="ID"></div> 之後的段落使用此步驟。第一個錨點之前的段落使用第一個步驟。',
    }),
    hint: z.string().optional().meta({ title: '提示文字' }),
    wave: z.boolean().optional().meta({ title: '信件波浪動畫' }),
    expand: z.string().optional().meta({
      title: '展開的信件 ID',
      description:
        '桌機在畫布上放大這封信。手機版型為段落間時，在段落間顯示放大的信。',
    }),
    mobile: z.enum(['inline', 'dock']).meta({
      title: '手機版型',
      'ui:enumNames': ['段落間', '畫面底部的信件堆'],
    }),
    letters: z.array(placementSchema).meta({
      title: '信件位置',
      description: `以 ${ARTBOARD.width}×${ARTBOARD.height} 畫布的信件中心定位。後面的信件疊在上層。`,
      'ui:options': { collapsible: true, titleKey: 'letter' },
    }),
  })
  .meta({
    'ui:order': ['id', 'hint', 'wave', 'expand', 'mobile', 'letters'],
  })

export const scrollLettersConfigSchema = z
  .object({
    background: z
      .url()
      .meta({ title: '背景紋理 URL', description: '只在桌機載入。' }),
    letters: z.array(letterSchema).meta({
      title: '信件',
      'ui:options': { collapsible: true, titleKey: 'id' },
    }),
    steps: z
      .array(stepSchema)
      .min(1)
      .meta({
        title: '步驟',
        'ui:options': { collapsible: true, titleKey: 'id' },
      }),
  })
  .meta({ title: '捲動信件', 'ui:order': ['background', 'letters', 'steps'] })

export type Letter = z.infer<typeof letterSchema>
export type Placement = z.infer<typeof placementSchema>
export type Step = z.infer<typeof stepSchema>
export type ScrollLettersConfig = z.infer<typeof scrollLettersConfigSchema>
