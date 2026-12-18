import { z } from 'zod'
import { defineEditor, editorField } from '../../utils/graphic/config-schema.ts'
import { axisDefaults as defaults, pointDefaults } from './defaults.ts'
import {
  colorSchema,
  createShellConfigSchema,
  type shellConfigSchema,
} from '../layout/config.ts'

export const tooltipTemplateSchema = editorField(
  z.string().trim().optional().meta({
    title: 'Tooltip 內容',
    description: '用 {{欄位名稱}} 帶入同一列的資料',
  }),
  { widget: 'textarea' },
)

export const showXAxisSchema = z.boolean().meta({ title: '顯示 X 軸' })

export const chartBackdropSchema = z
  .boolean()
  .meta({ title: '繪圖區底色與內距' })

const seriesName = z.string().trim().min(1).meta({ title: '系列名稱' })
export const seriesColorSchema = defineEditor(
  z.object({
    series: seriesName,
    color: colorSchema,
  }),
  { layout: 'pair' },
)

export const seriesStyleSchema = defineEditor(
  z.object({
    series: seriesName,
    type: z.enum(['solid-circle', 'hollow-circle']).meta({ title: '樣式' }),
  }),
  {
    fields: {
      type: {
        widget: 'radio',
        enumNames: { 'solid-circle': '實心圓', 'hollow-circle': '空心圓' },
      },
    },
  },
)
export type PointStyle = z.infer<typeof seriesStyleSchema>['type']

export const annotationLineSchema = defineEditor(
  z.object({
    value: z.number().meta({ title: '數值' }),
    label: z.string().trim().min(1).meta({ title: '標籤' }),
  }),
  { layout: 'pair' },
)

export type AnnotationLineConfig = z.infer<typeof annotationLineSchema>

export type ChartConfig = z.infer<typeof shellConfigSchema> & {
  seriesColors: z.infer<typeof seriesColorSchema>[]
}

export const column = editorField(z.string().trim().min(1), { column: true })
export const optionalColumn = editorField(z.string().trim().optional(), {
  column: true,
})
export const tickCount = z.number().int().min(1).max(20)

export const annotations = editorField(
  z
    .array(annotationLineSchema)
    .default(defaults.annotations)
    .meta({ title: '參考線' }),
  { titleKey: 'label' },
)
export const seriesColors = z
  .array(seriesColorSchema)
  .default(defaults.seriesColors)
  .meta({ title: '系列配色' })
export const hoverFields = {
  hoverFocusXAxis: z
    .boolean()
    .default(defaults.hoverFocusXAxis)
    .meta({ title: '滑過時標示 X 軸' }),
  hoverFocusYAxis: z
    .boolean()
    .default(defaults.hoverFocusYAxis)
    .meta({ title: '滑過時標示 Y 軸' }),
}

export const xyFields = {
  seriesColumn: optionalColumn.meta({ title: '系列' }),
  xColumn: column.default(defaults.xColumn).meta({ title: 'X 軸' }),
  xLabel: z.string().optional().meta({ title: 'X 軸標題' }),
  xSuffix: z.string().optional().meta({ title: 'X 軸數值後綴' }),
  annotations,
}

export const pointFields = {
  labelColumn: optionalColumn.meta({ title: '資料點標籤' }),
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
    .meta({ title: '不透明度（0–1）' }),
}

const commonFields = (valueAxis: string) => ({
  yLabel: z
    .string()
    .optional()
    .meta({ title: `${valueAxis}標題` }),
  yLabelHorizontalTexts: z
    .array(z.string().trim().min(1))
    .default(defaults.yLabelHorizontalTexts)
    .meta({
      title: `${valueAxis}標題橫排文字`,
      description: '輸入標題中要保持橫排的字詞',
    }),
  valueSuffix: z
    .string()
    .optional()
    .meta({ title: valueAxis === 'Y 軸' ? 'Y 軸數值後綴' : '數值後綴' }),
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
  ...hoverFields,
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
  seriesColors,
})

export function createChartConfigSchema<
  Fields extends Record<string, z.ZodType>,
>(title: string, fields: Fields, valueAxis = 'Y 軸') {
  return createShellConfigSchema(defaults)
    .extend(commonFields(valueAxis))
    .extend(fields)
    .meta({ title })
}

export const layoutGroup = {
  title: '版面與配色',
  rows: [['wide', 'ratio'], ['backdrop', 'chartBackdrop'], 'theme'],
} as const

export const legendGroup = {
  title: '圖例與系列配色',
  rows: ['showLegend', 'seriesColors'],
} as const

export const axisRows = [
  ['showXAxis', 'showYAxis'],
  ['showXGrid', 'showYGrid'],
] as const

export const valueAxisRows = [
  ['yLabel', 'valueSuffix'],
  ['yMin', 'yMax'],
  'yLabelHorizontalTexts',
  'annotations',
] as const

export const hoverRow = ['hoverFocusXAxis', 'hoverFocusYAxis'] as const

export const tooltipField = { showWhen: { showTooltip: true } } as const
