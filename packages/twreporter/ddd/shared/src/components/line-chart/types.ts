import { z } from 'zod'
import { lineChartDefaults as defaults } from '../chart/defaults.ts'
import {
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
    description: '輸入 {{name}} 帶入原本的標籤。',
  })

export const lineChartShowTooltipValueSchema = z
  .boolean()
  .meta({ title: '顯示 Tooltip 數值' })

export const lineChartConfigSchema = createChartConfigSchema('折線圖設定', {
  valueColumn: column
    .default(defaults.valueColumn)
    .meta({ title: '數值欄位', description: '數值留空時，折線會在該處中斷。' }),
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
    .meta({ title: '用虛線連接缺資料的區段' }),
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
  mobileXTickCount: tickCount
    .optional()
    .meta({ title: '手機 X 軸刻度數量', viewport: 'mobile' }),
  mobileYTickCount: tickCount
    .optional()
    .meta({ title: '手機 Y 軸刻度數量', viewport: 'mobile' }),
})
export type LineChartConfigInput = z.input<typeof lineChartConfigSchema>
export type LineChartConfig = z.infer<typeof lineChartConfigSchema>
