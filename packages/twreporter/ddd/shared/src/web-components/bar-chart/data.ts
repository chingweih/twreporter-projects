import {
  numericCell,
  requiredCell,
  requireCsvColumns,
  rowTooltip,
  type CSVData,
} from '../../utils/graphic/fetchers.ts'
import type {
  BarChartBar,
  BarChartGroup,
  BarChartConfig,
} from '../../components/bar-chart/types.ts'

export function parseBarChartCsv(
  csv: CSVData,
  {
    seriesColumn,
    valueColumn,
    groupColumn,
    labelColumn,
    tooltipTemplate,
    valueLabels,
  }: Pick<
    BarChartConfig,
    | 'seriesColumn'
    | 'valueColumn'
    | 'groupColumn'
    | 'labelColumn'
    | 'tooltipTemplate'
    | 'valueLabels'
  >,
): BarChartGroup[] {
  requireCsvColumns(csv, [
    seriesColumn,
    valueColumn,
    groupColumn ?? '',
    labelColumn ?? '',
    ...(valueLabels ?? []).map((label) => label.column),
  ])

  const groups = new Map<string, BarChartBar[]>()
  for (const [index, row] of csv.rows.entries()) {
    const series = requiredCell(row, seriesColumn, index)
    const value = numericCell(row, valueColumn, index)
    const group = groupColumn ? row[groupColumn].trim() : ''
    const label = labelColumn ? row[labelColumn].trim() : ''
    const bar: BarChartBar = {
      series,
      value,
      label: label || undefined,
      tooltip: rowTooltip(row, tooltipTemplate),
      ...(valueLabels?.length
        ? {
            valueLabels: valueLabels.map(({ column, position }) => ({
              text: row[column].trim(),
              position,
            })),
          }
        : {}),
    }
    const bars = groups.get(group)
    if (bars) bars.push(bar)
    else groups.set(group, [bar])
  }
  return Array.from(groups, ([label, bars]) => ({
    label: label || undefined,
    bars,
  }))
}
