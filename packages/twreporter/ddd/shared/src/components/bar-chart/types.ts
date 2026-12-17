import { z } from 'zod'
import defaults from '../../../public/bar-chart/defaults.json' with { type: 'json' }
import { colorSchema, createShellConfigSchema } from '../layout/config.ts'
import { chartBackdropSchema, showXAxisSchema } from '../chart/config.ts'

export const barChartModeSchema = z.enum([
  'grouped',
  'stacked',
  'stacked-percent',
])
export type BarChartMode = z.infer<typeof barChartModeSchema>
export const barChartGroupGapSchema = z.number().nonnegative().meta({
  title: '組間距（px）',
  description: '一般／分組圖各組之間的額外間距；堆疊圖不使用此設定。',
})
export const barChartValuePositionSchema = z
  .enum(['left', 'center', 'outside', 'stretch'])
  .optional()
  .meta({
    title: '數值位置',
    'ui:enumNames': ['靠左', '置中', '外側', '兩端對齊（中間置中）'],
    description: '留空時，堆疊圖置中，一般／分組圖放在外側。',
  })
export const barChartShowValuesSchema = z
  .boolean()
  .meta({ title: '顯示長條數值' })
export const barChartShowTotalsSchema = z
  .boolean()
  .meta({ title: '顯示堆疊總值' })
export const barChartAxisFontSizeSchema = z.number().min(8).max(48).optional()

export const barChartGapSchema = z.number().nonnegative().meta({
  title: '長條間距（px）',
  description: '長條之間的像素間距；堆疊圖調整各組間距。空間不足時會縮小間距。',
})

export const barChartOrientationSchema = z.enum(['vertical', 'horizontal'])

export const barChartAnnotationSchema = z
  .object({
    value: z.number().meta({ title: '數值' }),
    label: z.string().trim().min(1).meta({ title: '標籤' }),
  })
  .meta({ 'ui:order': ['value', 'label'] })

export type BarChartOrientation = z.infer<typeof barChartOrientationSchema>

export type BarChartAnnotation = z.infer<typeof barChartAnnotationSchema>

export type BarChartBar = {
  axisValue?: number
  series: string
  value: number
  valueLabel?: string
  valuePosition?: 'left' | 'right' | 'center' | 'outside'
  outsideValueLabel?: string
  valueLabels?: readonly {
    text: string
    position: 'left' | 'right' | 'center' | 'outside'
  }[]
  label?: string
}

export type BarChartGroup = {
  label?: string
  emphasized?: boolean
  gapAfter?: number
  separatorAfter?: boolean
  bars: readonly BarChartBar[]
}

export type BarChartProps = {
  sortOrder?: 'original' | 'ascending' | 'descending'
  sortBy?: string
  hoverFocusXAxis?: boolean
  hoverFocusYAxis?: boolean
  showXGrid?: boolean
  showTooltip?: boolean
  xAxisPosition?: 'top' | 'bottom'
  valueTicks?: readonly { value: number; label: string }[]
  label: string
  groups: readonly BarChartGroup[]
  orientation?: BarChartOrientation
  mode?: BarChartMode
  chartBackdrop?: boolean
  barGap?: number
  groupGap?: number
  showXAxis?: boolean
  showValues?: boolean
  valueSeries?: readonly string[]
  valueTopN?: number
  showTotals?: boolean
  valuePosition?: 'left' | 'center' | 'outside' | 'stretch'
  xAxisFontSize?: number
  yAxisFontSize?: number
  mobileXTickCount?: number
  mobileYTickCount?: number
  showLegend?: boolean
  axisLabel?: string
  colors?: Readonly<Record<string, string>>
  annotations?: readonly BarChartAnnotation[]
  valueSuffix?: string
  formatValue?: (value: number) => string
}

const seriesColorSchema = z
  .object({
    series: z.string().trim().min(1).meta({ title: '系列名稱' }),
    color: colorSchema,
  })
  .meta({ 'ui:order': ['series', 'color'] })

export const barChartConfigSchema = createShellConfigSchema(defaults)
  .extend({
    seriesColumn: z.string().trim().min(1).default(defaults.seriesColumn).meta({
      title: '系列欄位',
      description: '系列名稱用於圖例與配色。',
    }),
    valueColumn: z.string().trim().min(1).default(defaults.valueColumn).meta({
      title: '數值欄位',
    }),
    groupColumn: z.string().trim().optional().meta({
      title: '分組欄位',
      description: '欄位值相同的資料歸為一組，空白值歸為無標籤的一組。',
    }),
    labelColumn: z.string().trim().optional().meta({ title: '長條標籤欄位' }),
    mode: barChartModeSchema
      .default(barChartModeSchema.parse(defaults.mode))
      .meta({
        title: '呈現方式',
        'ui:enumNames': ['一般／分組', '堆疊', '百分比堆疊'],
      }),
    orientation: barChartOrientationSchema
      .default(barChartOrientationSchema.parse(defaults.orientation))
      .meta({ title: '方向', 'ui:enumNames': ['直向', '橫向'] }),
    showLegend: z.boolean().default(defaults.showLegend).meta({
      title: '顯示圖例',
    }),
    chartBackdrop: chartBackdropSchema.default(defaults.chartBackdrop),
    barGap: barChartGapSchema.default(defaults.barGap),
    groupGap: barChartGroupGapSchema.default(defaults.groupGap),
    showXAxis: showXAxisSchema.default(defaults.showXAxis),
    hoverFocusXAxis: z
      .boolean()
      .default(true)
      .meta({ title: 'Hover 聚焦 X 軸刻度' }),
    hoverFocusYAxis: z
      .boolean()
      .default(true)
      .meta({ title: 'Hover 聚焦 Y 軸刻度' }),
    showValues: barChartShowValuesSchema.default(defaults.showValues),
    showTotals: barChartShowTotalsSchema.default(defaults.showTotals),
    valuePosition: barChartValuePositionSchema,
    valueLabels: z
      .array(
        z
          .object({
            column: z.string().trim().min(1).meta({
              title: '資料欄位',
              description: '直接使用該欄文字，單位與格式由資料提供。',
            }),
            position: z.enum(['left', 'center', 'outside']).meta({
              title: '位置',
              'ui:enumNames': ['靠左', '置中', '外側'],
            }),
          })
          .meta({ 'ui:order': ['column', 'position'] }),
      )
      .max(2)
      .optional()
      .meta({
        title: '自訂數值標籤',
        description:
          '最多兩個；留空沿用數值欄位與數值位置。請選不同位置以避免重疊。',
        'ui:options': { titleKey: 'column', collapsible: true },
      }),
    xAxisFontSize: barChartAxisFontSizeSchema.meta({
      title: 'X 軸字級（px）',
      description: '留空沿用 responsive theme 字級。',
    }),
    yAxisFontSize: barChartAxisFontSizeSchema.meta({
      title: 'Y 軸字級（px）',
      description: '留空沿用 responsive theme 字級。',
    }),
    axisLabel: z.string().optional().meta({ title: '數值軸標籤' }),
    valueSuffix: z.string().optional().meta({ title: '數值後綴' }),
    seriesColors: z
      .array(seriesColorSchema)
      .default(defaults.seriesColors)
      .meta({
        title: '系列配色',
        'ui:options': { titleKey: 'series', collapsible: true },
      }),
    annotations: z
      .array(barChartAnnotationSchema)
      .default(defaults.annotations)
      .meta({
        title: '參考線',
        'ui:options': { titleKey: 'label', collapsible: true },
      }),
  })
  .meta({
    title: '長條圖設定',
    'ui:order': [
      'title',
      'subtitle',
      'seriesColumn',
      'valueColumn',
      'groupColumn',
      'labelColumn',
      'orientation',
      'mode',
      'axisLabel',
      'valueSuffix',
      'showLegend',
      'chartBackdrop',
      'barGap',
      'groupGap',
      'showXAxis',
      'hoverFocusXAxis',
      'hoverFocusYAxis',
      'showValues',
      'showTotals',
      'valuePosition',
      'valueLabels',
      'xAxisFontSize',
      'yAxisFontSize',
      'seriesColors',
      'annotations',
      'footnotes',
      'wide',
      'backdrop',
      'ratio',
      'theme',
    ],
  })

export type BarChartConfig = z.infer<typeof barChartConfigSchema>
