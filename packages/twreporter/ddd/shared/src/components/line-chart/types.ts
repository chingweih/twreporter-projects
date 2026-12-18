import { z } from 'zod'
import { defineEditor } from '../../utils/graphic/config-schema.ts'
import { contentGroup } from '../layout/config.ts'
import { lineChartDefaults as defaults } from '../chart/defaults.ts'
import {
  tooltipField,
  layoutGroup,
  hoverRow,
  legendGroup,
  axisRows,
  valueAxisRows,
  column,
  createChartConfigSchema,
  tickCount,
  xyFields,
} from '../chart/config.ts'

export const lineChartTooltipLabelTemplateSchema = z
  .string()
  .trim()
  .min(1)
  .meta({
    title: 'Tooltip 標籤格式',
    description: '用 {{name}} 帶入原標籤',
  })

export const lineChartShowTooltipValueSchema = z
  .boolean()
  .meta({ title: '顯示 Tooltip 數值' })

const config = createChartConfigSchema('折線圖設定', {
  valueColumn: column.default(defaults.valueColumn).meta({ title: '數值' }),
  ...xyFields,
  showArea: z
    .boolean()
    .default(defaults.showArea)
    .meta({ title: '顯示漸層面積' }),
  showValue: z
    .boolean()
    .default(defaults.showValue)
    .meta({ title: '顯示資料點數值' }),
  showTooltipValue: lineChartShowTooltipValueSchema.default(
    defaults.showTooltipValue,
  ),
  tooltipLabelTemplate: lineChartTooltipLabelTemplateSchema.optional(),
  showXGrid: z
    .boolean()
    .default(defaults.showXGrid)
    .meta({ title: '顯示垂直網格線' }),
  gridHover: z
    .boolean()
    .default(defaults.gridHover)
    .meta({ title: '滑過網格線時顯示各系列數值' }),
  connectGaps: z
    .boolean()
    .default(defaults.connectGaps)
    .meta({ title: '用虛線連接缺值區段' }),
  gapDasharray: z
    .string()
    .trim()
    .regex(/^\d+(?:\.\d+)?(?:[ ,]+\d+(?:\.\d+)?)*$/)
    .default(defaults.gapDasharray)
    .meta({ title: '虛線長度與間距（px）' }),
  lineWidth: z
    .number()
    .nonnegative()
    .default(defaults.lineWidth)
    .meta({ title: '折線寬度（px）' }),
  linePointRadius: z
    .number()
    .nonnegative()
    .default(defaults.linePointRadius)
    .meta({ title: '資料點半徑（px）' }),
  showAllXTicks: z
    .boolean()
    .default(defaults.showAllXTicks)
    .meta({ title: '顯示所有 X 軸刻度' }),
  xTickCount: tickCount
    .default(defaults.xTickCount)
    .meta({ title: 'X 軸刻度數量' }),
  mobileXTickCount: tickCount.optional().meta({ title: '手機 X 軸刻度數量' }),
  mobileYTickCount: tickCount.optional().meta({ title: '手機 Y 軸刻度數量' }),
})

export const lineChartConfigSchema = defineEditor(config, {
  fields: {
    tooltipTemplate: tooltipField,
    gapDasharray: { showWhen: { connectGaps: true } },
    xTickCount: { showWhen: { showAllXTicks: false } },
    showTooltipValue: tooltipField,
    tooltipLabelTemplate: tooltipField,
  },
  groups: [
    {
      title: '折線樣式',
      rows: [
        ['lineWidth', 'linePointRadius'],
        ['showArea', 'showValue'],
        'connectGaps',
        'gapDasharray',
      ],
    },
    contentGroup,
    { title: '資料欄位', rows: [['xColumn', 'valueColumn'], 'seriesColumn'] },
    {
      title: '座標軸與參考線',
      rows: [
        ...axisRows,
        ['xLabel', 'xSuffix'],
        'showAllXTicks',
        ['xTickCount', 'yTickCount'],
        ['mobileXTickCount', 'mobileYTickCount'],
        ...valueAxisRows,
      ],
    },
    legendGroup,
    {
      title: '互動與 Tooltip',
      rows: [
        hoverRow,
        'gridHover',
        ['showTooltip', 'showTooltipValue'],
        'tooltipLabelTemplate',
        'tooltipTemplate',
      ],
    },
    layoutGroup,
  ],
})

export type LineChartConfigInput = z.input<typeof lineChartConfigSchema>
export type LineChartConfig = z.infer<typeof lineChartConfigSchema>
