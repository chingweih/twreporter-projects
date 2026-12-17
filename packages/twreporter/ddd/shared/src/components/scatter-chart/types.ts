import { z } from 'zod'
import { scatterChartDefaults as defaults } from '../chart/defaults.ts'
import {
  column,
  createChartConfigSchema,
  pointFields,
  tickCount,
  xyFields,
} from '../chart/config.ts'

export const scatterChartConfigSchema = createChartConfigSchema('散布圖設定', {
  yColumn: column.default(defaults.yColumn).meta({ title: 'Y 軸欄位' }),
  ...xyFields,
  ...pointFields,
  xMin: z.number().optional().meta({ title: 'X 軸最小值' }),
  xMax: z.number().optional().meta({ title: 'X 軸最大值' }),
  xTickCount: tickCount
    .default(defaults.xTickCount)
    .meta({ title: 'X 軸刻度數量' }),
  showTrendLine: z
    .boolean()
    .default(defaults.showTrendLine)
    .meta({ title: '顯示線性趨勢線' }),
  tooltipXLabel: z.string().optional().meta({ title: 'Tooltip 的 X 軸標籤' }),
  tooltipYLabel: z.string().optional().meta({ title: 'Tooltip 的 Y 軸標籤' }),
  tooltipSwatch: z
    .boolean()
    .default(defaults.tooltipSwatch)
    .meta({ title: '顯示 Tooltip 色塊' }),
})
export type ScatterChartConfigInput = z.input<typeof scatterChartConfigSchema>
export type ScatterChartConfig = z.infer<typeof scatterChartConfigSchema>
