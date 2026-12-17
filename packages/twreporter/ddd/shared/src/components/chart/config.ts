import { z } from 'zod'
import { axisDefaults as defaults, pointDefaults } from './defaults.ts'
import {
  colorSchema,
  createShellConfigSchema,
  type shellConfigSchema,
} from '../layout/config.ts'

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

export const column = z.string().trim().min(1)
const labelColumn = z
  .string()
  .trim()
  .optional()
  .meta({ title: '資料點標籤欄位' })
export const tickCount = z.number().int().min(1).max(20)
export const xyFields = {
  seriesColumn: z.string().trim().optional().meta({ title: '系列欄位' }),
  xColumn: column.default(defaults.xColumn).meta({ title: 'X 軸欄位' }),
  xLabel: z.string().optional().meta({ title: 'X 軸標題' }),
  xSuffix: z.string().optional().meta({ title: 'X 軸數值後綴' }),
  annotations: z
    .array(annotationLineSchema)
    .default(defaults.annotations)
    .meta({
      title: '參考線',
      'ui:options': { titleKey: 'label', collapsible: true },
    }),
}
export const pointFields = {
  labelColumn,
  showXGrid: z
    .boolean()
    .default(pointDefaults.showXGrid)
    .meta({ title: '顯示垂直網格線' }),
  pointRadius: z
    .number()
    .positive()
    .max(20)
    .default(pointDefaults.pointRadius)
    .meta({ title: '圓點半徑（px）' }),
  pointOpacity: z
    .number()
    .min(0)
    .max(1)
    .default(pointDefaults.pointOpacity)
    .meta({ title: '圓點不透明度' }),
}

const commonFields = (valueAxis: string) => ({
  yLabel: z
    .string()
    .optional()
    .meta({ title: `${valueAxis}標題` }),
  yLabelHorizontalTexts: z
    .array(column)
    .default(defaults.yLabelHorizontalTexts)
    .meta({ title: `${valueAxis}標題橫排文字` }),
  valueSuffix: z.string().optional().meta({ title: '數值後綴' }),
  yMin: z
    .number()
    .optional()
    .meta({ title: `${valueAxis}最小值` }),
  yMax: z
    .number()
    .optional()
    .meta({ title: `${valueAxis}最大值` }),
  yTickCount: tickCount
    .default(defaults.yTickCount)
    .meta({ title: `${valueAxis}刻度數量` }),
  showXAxis: showXAxisSchema.default(defaults.showXAxis),
  showYAxis: z
    .boolean()
    .default(defaults.showYAxis)
    .meta({ title: '顯示 Y 軸' }),
  showYGrid: z
    .boolean()
    .default(defaults.showYGrid)
    .meta({ title: '顯示水平網格線' }),
  hoverFocusXAxis: z
    .boolean()
    .default(defaults.hoverFocusXAxis)
    .meta({ title: 'Hover 聚焦 X 軸刻度' }),
  hoverFocusYAxis: z
    .boolean()
    .default(defaults.hoverFocusYAxis)
    .meta({ title: 'Hover 聚焦 Y 軸刻度' }),
  showTooltip: z
    .boolean()
    .default(defaults.showTooltip)
    .meta({ title: '顯示 Tooltip' }),
  tooltipTemplate: tooltipTemplateSchema,
  showLegend: z
    .boolean()
    .default(defaults.showLegend)
    .meta({ title: '顯示圖例' }),
  chartBackdrop: chartBackdropSchema.default(defaults.chartBackdrop),
  seriesColors: z
    .array(seriesColorSchema)
    .default(defaults.seriesColors)
    .meta({
      title: '系列配色',
      'ui:options': { titleKey: 'series', collapsible: true },
    }),
})

export function createChartConfigSchema<
  Fields extends Record<string, z.ZodType>,
>(title: string, fields: Fields, valueAxis = 'Y 軸') {
  const common = commonFields(valueAxis)
  return createShellConfigSchema(defaults)
    .extend(common)
    .extend(fields)
    .meta({
      title,
      'ui:order': [
        'title',
        'subtitle',
        ...Object.keys(fields),
        ...Object.keys(common),
        'footnotes',
        'wide',
        'backdrop',
        'ratio',
        'theme',
      ],
    })
}
