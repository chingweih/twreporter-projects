import { z } from 'zod'

const coordinates = {
  x: z.number().meta({ title: '左緣（%）', 'ui:layout': 'two-column' }),
  y: z
    .number()
    .int()
    .nonnegative()
    .meta({ title: '上緣（px）', 'ui:layout': 'two-column' }),
}

const photoPosition = z
  .object({
    ...coordinates,
    height: z.number().int().positive().meta({ title: '高度（px）' }),
  })
  .meta({ 'ui:order': ['x', 'y', 'height'] })

const textPosition = z
  .object({
    ...coordinates,
    width: z.number().positive().meta({ title: '寬度（%）' }),
  })
  .meta({ 'ui:order': ['x', 'y', 'width'] })

function placements<T extends z.ZodObject>(position: T) {
  return {
    desktop: position.meta({ title: '桌機位置' }),
    mobile: position.optional().meta({
      title: '手機位置',
      description: '寬度小於 768px 時使用。留空沿用桌機位置。',
    }),
  }
}

const image = z
  .object({
    src: z.url().meta({ title: '圖片 URL' }),
    alt: z.string().optional().meta({ title: '替代文字' }),
    ...placements(photoPosition),
  })
  .meta({ 'ui:order': ['src', 'alt', 'desktop', 'mobile'] })

const text = z
  .object({
    content: z.string().meta({ title: '文字', 'ui:widget': 'textarea' }),
    desktopFontSize: z.number().positive().meta({
      title: '桌機字級（px）',
      'ui:layout': 'two-column',
    }),
    mobileFontSize: z.number().positive().optional().meta({
      title: '手機字級（px）',
      description: '留空沿用桌機字級。',
      'ui:layout': 'two-column',
    }),
    align: z
      .enum(['left', 'center', 'right'])
      .optional()
      .meta({
        title: '對齊方式',
        'ui:enumNames': ['靠左', '置中', '靠右'],
      }),
    ...placements(textPosition),
  })
  .meta({
    'ui:order': [
      'content',
      'desktopFontSize',
      'mobileFontSize',
      'align',
      'desktop',
      'mobile',
    ],
  })

export const photoWallConfigSchema = z
  .object({
    desktopHeight: z.number().positive().meta({ title: '桌機高度（px）' }),
    mobileHeight: z.number().positive().optional().meta({
      title: '手機高度（px）',
      description: '留空沿用桌機高度。',
    }),
    background: z.url().optional().meta({ title: '背景紋理 URL' }),
    images: z.array(image).meta({
      title: '圖片',
      'ui:options': { collapsible: true, titleKey: 'src' },
    }),
    texts: z.array(text).meta({
      title: '文字',
      'ui:options': { collapsible: true, titleKey: 'content' },
    }),
  })
  .meta({
    title: '圖文編排',
    'ui:order': [
      'desktopHeight',
      'mobileHeight',
      'background',
      'images',
      'texts',
    ],
  })

export type PhotoWallConfig = z.infer<typeof photoWallConfigSchema>
export type Position = PhotoWallConfig['images' | 'texts'][number]['desktop']
export type Box = z.infer<typeof textPosition>
export type TextBlock = z.infer<typeof text>
