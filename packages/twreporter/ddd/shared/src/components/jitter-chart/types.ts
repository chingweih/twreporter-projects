import { z } from 'zod'
import { jitterChartDefaults as defaults } from '../chart/defaults.ts'
import {
  annotationLineSchema,
  seriesStyleSchema,
  column,
  createChartConfigSchema,
  pointFields,
  xyFields,
} from '../chart/config.ts'

export const jitterAnnotationSchema = z.discriminatedUnion('type', [
  annotationLineSchema
    .extend({
      type: z.literal('line').optional().meta({ 'ui:widget': 'hidden' }),
    })
    .meta({ title: '固定數值', 'ui:order': ['type', 'value', 'label'] }),
  z
    .object({
      type: z.literal('median').meta({ 'ui:widget': 'hidden' }),
      label: z.string().optional().meta({
        title: '中位數標籤',
        description:
          '用 {{value}} 帶入各類別的中位數，例如「中位{{value}}月」。',
      }),
    })
    .meta({ title: '各類別中位數' }),
])
export type JitterAnnotation = z.infer<typeof jitterAnnotationSchema>
const valueScale = z.enum(['linear', 'log'])

export const jitterChartConfigSchema = createChartConfigSchema(
  '抖動散布圖設定',
  {
    categoryColumn: column.default(defaults.categoryColumn).meta({
      title: '類別欄位',
      description: '依這個欄位排列類別，並分別計算中位數。',
    }),
    groupColumn: z
      .string()
      .trim()
      .optional()
      .meta({ title: '分組欄位', description: '留空時只依類別排列。' }),
    valueColumn: column
      .default(defaults.valueColumn)
      .meta({ title: '數值欄位' }),
    seriesColumn: xyFields.seriesColumn.meta({
      title: '配色欄位',
      description: '留空時依類別配色。可在「系列配色」指定各系列的顏色。',
    }),
    legendStyleColumn: z.string().trim().optional().meta({
      title: '樣式欄位',
      description: '可與配色欄位不同。留空時全部顯示實心圓。',
    }),
    seriesStyles: z
      .array(seriesStyleSchema)
      .default(defaults.seriesStyles)
      .meta({
        title: '系列樣式',
        description:
          '系列名稱須與樣式欄位的值相同。未指定樣式的系列顯示為實心圓。',
        'ui:options': { titleKey: 'series', collapsible: true },
      }),
    valueScale: valueScale.default(defaults.valueScale).meta({
      title: '數值軸刻度',
      'ui:enumNames': ['線性', '對數'],
      description: '使用對數刻度時，數值、軸範圍和參考線都必須大於 0。',
    }),
    stackVertically: z.boolean().default(defaults.stackVertically).meta({
      title: '垂直排列類別與分組',
      description: '每個類別各占一列，數值由左至右增加。',
    }),
    ...pointFields,
    annotations: z
      .array(jitterAnnotationSchema)
      .default(defaults.annotations)
      .meta({
        title: '參考線',
        'ui:options': { titleKey: 'label', collapsible: true },
      }),
  },
  '數值軸',
)
export type JitterChartConfigInput = z.input<typeof jitterChartConfigSchema>
export type JitterChartConfig = z.infer<typeof jitterChartConfigSchema>

export type JitterPoint = {
  category: string
  group?: string
  series?: string
  styleSeries?: string
  value: number
  label?: string
  tooltip?: string
}

export type JitterLayoutOptions = {
  data: readonly JitterPoint[]
  annotations?: readonly JitterAnnotation[]
} & Partial<
  Pick<
    JitterChartConfig,
    | 'stackVertically'
    | 'pointRadius'
    | 'showXAxis'
    | 'valueScale'
    | 'yLabel'
    | 'yMin'
    | 'yMax'
    | 'yTickCount'
  >
>

export type JitterChartProps = JitterLayoutOptions & {
  label: string
  colors?: Readonly<Record<string, string>>
} & Partial<
    Pick<
      JitterChartConfig,
      | 'seriesStyles'
      | 'showYAxis'
      | 'showYGrid'
      | 'showXGrid'
      | 'hoverFocusXAxis'
      | 'hoverFocusYAxis'
      | 'showLegend'
      | 'showTooltip'
      | 'chartBackdrop'
      | 'pointOpacity'
      | 'yLabelHorizontalTexts'
      | 'valueSuffix'
    >
  >
