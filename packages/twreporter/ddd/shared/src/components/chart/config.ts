import { z } from 'zod'
import { colorSchema, type shellConfigSchema } from '../layout/config.ts'

export const tooltipTemplateSchema = z.string().trim().optional().meta({
  title: 'Tooltip 內容',
  description: '用 {{欄位名稱}} 帶入同一列的資料，可換行。留空時顯示預設內容。',
  'ui:widget': 'textarea',
})

export const showXAxisSchema = z.boolean().meta({ title: '顯示 X 軸' })

export const chartBackdropSchema = z.boolean().meta({
  title: '圖表底色與內距',
  description: '關閉後，移除圖表區域的背景色與 padding。',
})

const seriesName = z.string().trim().min(1).meta({ title: '系列名稱' })
export const seriesColorSchema = z
  .object({
    series: seriesName,
    color: colorSchema,
  })
  .meta({ 'ui:order': ['series', 'color'] })

export const seriesStyleSchema = z
  .object({
    series: seriesName,
    type: z.enum(['solid-circle', 'hollow-circle']).meta({
      title: '樣式',
      'ui:enumNames': ['實心圓', '空心圓'],
    }),
  })
  .meta({ 'ui:order': ['series', 'type'] })
export type PointStyle = z.infer<typeof seriesStyleSchema>['type']

export const annotationLineSchema = z
  .object({
    value: z.number().meta({ title: '數值' }),
    label: z.string().trim().min(1).meta({ title: '標籤' }),
  })
  .meta({ 'ui:order': ['value', 'label'] })

export type AnnotationLineConfig = z.infer<typeof annotationLineSchema>

export type ChartConfig = z.infer<typeof shellConfigSchema> & {
  seriesColors: z.infer<typeof seriesColorSchema>[]
}
