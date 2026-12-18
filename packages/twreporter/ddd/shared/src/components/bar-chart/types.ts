import { z } from 'zod'
import { defineEditor, editorField } from '../../utils/graphic/config-schema.ts'
import { contentGroup, createShellConfigSchema } from '../layout/config.ts'
import { barChartDefaults as defaults } from '../chart/defaults.ts'
import {
  layoutGroup,
  hoverRow,
  legendGroup,
  column,
  optionalColumn,
  annotations,
  type AnnotationLineConfig,
  chartBackdropSchema,
  showXAxisSchema,
  seriesColors,
  hoverFields,
  tooltipTemplateSchema,
} from '../chart/config.ts'

export const barChartModeSchema = z.enum([
  'grouped',
  'stacked',
  'stacked-percent',
])
export type BarChartMode = z.infer<typeof barChartModeSchema>
export const barChartGroupGapSchema = z
  .number()
  .nonnegative()
  .meta({ title: '組間距（px）' })
export const barChartValuePositionSchema = editorField(
  z
    .enum(['left', 'center', 'outside', 'stretch'])
    .optional()
    .meta({ title: '數值位置' }),
  {
    enumNames: {
      left: '靠左',
      center: '置中',
      outside: '外側',
      stretch: '兩端對齊（中間置中）',
    },
    placeholder: '自動',
  },
)
export const barChartShowValuesSchema = z
  .boolean()
  .meta({ title: '顯示長條數值' })
export const barChartShowTotalsSchema = z
  .boolean()
  .meta({ title: '顯示堆疊總值' })
export const barChartAxisFontSizeSchema = z.number().min(8).max(48).optional()

export const barChartGapSchema = z
  .number()
  .nonnegative()
  .meta({ title: '長條間距（px）' })

export const barChartOrientationSchema = z.enum(['vertical', 'horizontal'])

export type BarChartOrientation = z.infer<typeof barChartOrientationSchema>

export type BarChartAnnotation = AnnotationLineConfig

export type BarChartBar = {
  axisValue?: number
  series: string
  tooltip?: string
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

const valueLabelSchema = defineEditor(
  z.object({
    column: column.meta({ title: '資料欄位' }),
    position: z.enum(['left', 'center', 'outside']).meta({ title: '位置' }),
  }),
  {
    fields: {
      position: {
        widget: 'radio',
        enumNames: { left: '靠左', center: '置中', outside: '外側' },
      },
    },
  },
)

const config = createShellConfigSchema(defaults)
  .extend({
    seriesColumn: column.default(defaults.seriesColumn).meta({ title: '系列' }),
    valueColumn: column.default(defaults.valueColumn).meta({ title: '數值' }),
    groupColumn: optionalColumn.meta({ title: '分組' }),
    labelColumn: optionalColumn.meta({ title: '長條標籤' }),
    tooltipTemplate: tooltipTemplateSchema,
    mode: barChartModeSchema.default(defaults.mode).meta({ title: '呈現方式' }),
    orientation: barChartOrientationSchema
      .default(defaults.orientation)
      .meta({ title: '方向' }),
    showLegend: z
      .boolean()
      .default(defaults.showLegend)
      .meta({ title: '顯示圖例' }),
    chartBackdrop: chartBackdropSchema.default(defaults.chartBackdrop),
    barGap: barChartGapSchema.default(defaults.barGap),
    groupGap: barChartGroupGapSchema.default(defaults.groupGap),
    showXAxis: showXAxisSchema.default(defaults.showXAxis),
    ...hoverFields,
    showValues: barChartShowValuesSchema.default(defaults.showValues),
    showTotals: barChartShowTotalsSchema.default(defaults.showTotals),
    valuePosition: barChartValuePositionSchema,
    valueLabels: z.array(valueLabelSchema).max(2).optional().meta({
      title: '自訂數值標籤',
      description: '最多兩個，位置請錯開',
    }),
    xAxisFontSize: barChartAxisFontSizeSchema.meta({ title: 'X 軸字級（px）' }),
    yAxisFontSize: barChartAxisFontSizeSchema.meta({ title: 'Y 軸字級（px）' }),
    axisLabel: z.string().optional().meta({ title: '數值軸標籤' }),
    valueSuffix: z.string().optional().meta({ title: '數值後綴' }),
    seriesColors,
    annotations,
  })
  .meta({ title: '長條圖設定' })

export const barChartConfigSchema = defineEditor(config, {
  fields: {
    orientation: {
      widget: 'radio',
      enumNames: { vertical: '直向', horizontal: '橫向' },
    },
    mode: {
      widget: 'radio',
      enumNames: {
        grouped: '一般／分組',
        stacked: '堆疊',
        'stacked-percent': '百分比堆疊',
      },
    },
    groupGap: { showWhen: { mode: 'grouped' } },
    showTotals: { showWhen: { mode: ['stacked', 'stacked-percent'] } },
    valuePosition: { showWhen: { showValues: true } },
    valueLabels: { showWhen: { showValues: true }, titleKey: 'column' },
    xAxisFontSize: { placeholder: '自動' },
    yAxisFontSize: { placeholder: '自動' },
  },
  groups: [
    {
      title: '長條樣式',
      rows: ['orientation', 'mode', ['barGap', 'groupGap']],
    },
    contentGroup,
    {
      title: '資料欄位',
      rows: [
        ['seriesColumn', 'valueColumn'],
        ['groupColumn', 'labelColumn'],
      ],
    },
    {
      title: '數值標籤',
      rows: [['showValues', 'showTotals'], 'valuePosition', 'valueLabels'],
    },
    {
      title: '座標軸與參考線',
      rows: [
        'showXAxis',
        ['axisLabel', 'valueSuffix'],
        ['xAxisFontSize', 'yAxisFontSize'],
        'annotations',
      ],
    },
    legendGroup,
    { title: '互動與 Tooltip', rows: [hoverRow, 'tooltipTemplate'] },
    layoutGroup,
  ],
})

export type BarChartConfigInput = z.input<typeof barChartConfigSchema>
export type BarChartConfig = z.infer<typeof barChartConfigSchema>
