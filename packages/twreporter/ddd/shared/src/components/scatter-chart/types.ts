import { z } from 'zod'
import { defineEditor } from '../../utils/graphic/config-schema.ts'
import { contentGroup } from '../layout/config.ts'
import { scatterChartDefaults as defaults } from '../chart/defaults.ts'
import {
  tooltipField,
  layoutGroup,
  hoverRow,
  legendGroup,
  axisRows,
  valueAxisRows,
  column,
  createChartConfigSchema,
  pointFields,
  tickCount,
  xyFields,
} from '../chart/config.ts'

const config = createChartConfigSchema('散布圖設定', {
  yColumn: column.default(defaults.yColumn).meta({ title: 'Y 軸' }),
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

export const scatterChartConfigSchema = defineEditor(config, {
  fields: {
    tooltipTemplate: tooltipField,
    tooltipXLabel: tooltipField,
    tooltipYLabel: tooltipField,
    tooltipSwatch: tooltipField,
  },
  groups: [
    {
      title: '散布點與趨勢線',
      rows: [['pointRadius', 'pointOpacity'], 'showTrendLine'],
    },
    contentGroup,
    {
      title: '資料欄位',
      rows: [
        ['xColumn', 'yColumn'],
        ['seriesColumn', 'labelColumn'],
      ],
    },
    {
      title: '座標軸與參考線',
      rows: [
        ...axisRows,
        ['xLabel', 'xSuffix'],
        ['xMin', 'xMax'],
        ['xTickCount', 'yTickCount'],
        ...valueAxisRows,
      ],
    },
    legendGroup,
    {
      title: '互動與 Tooltip',
      rows: [
        hoverRow,
        ['showTooltip', 'tooltipSwatch'],
        ['tooltipXLabel', 'tooltipYLabel'],
        'tooltipTemplate',
      ],
    },
    layoutGroup,
  ],
})

export type ScatterChartConfigInput = z.input<typeof scatterChartConfigSchema>
export type ScatterChartConfig = z.infer<typeof scatterChartConfigSchema>
