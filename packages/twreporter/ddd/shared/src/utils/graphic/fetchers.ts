import Papa from 'papaparse'
import { z, type ZodType } from 'zod'
import { textReplace } from '../text/text-replace.ts'

export async function fetchText(url: string, signal?: AbortSignal) {
  const response = await fetch(url, { signal })
  if (!response.ok) {
    throw new Error(
      `Failed to fetch text (${response.status} ${response.statusText}): ${url}`,
    )
  }
  return response.text()
}

export async function fetchJson<Value>(
  url: string,
  schema: ZodType<Value>,
  signal?: AbortSignal,
): Promise<Value> {
  const response = await fetch(url, { signal })
  if (!response.ok) {
    throw new Error(
      `Failed to fetch JSON (${response.status} ${response.statusText}): ${url}`,
    )
  }
  return schema.parse(await response.json())
}

const csvNumber = z
  .string()
  .trim()
  .regex(/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/)
  .transform((value) => Number(value.replaceAll(',', '')))
  .pipe(z.number())

export function parseCsv(csvText: string) {
  const result = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    dynamicTyping: false,
    skipEmptyLines: 'greedy',
  })

  const errors = result.errors.filter(
    (error) => error.code !== 'UndetectableDelimiter',
  )
  if (errors.length > 0) {
    throw new Error(
      `Failed to parse CSV: ${errors.map((error) => error.message).join('; ')}`,
    )
  }

  return {
    rows: result.data,
    headers: result.meta.fields ?? [],
  }
}

export type CSVData = ReturnType<typeof parseCsv>

export function rowTooltip(row: CSVData['rows'][number], template?: string) {
  return template ? textReplace(template, row) || undefined : undefined
}

export function tooltipRowColumns(
  rows?: readonly {
    leftColumn?: string
    rightColumn?: string
    leftText?: string
    rightText?: string
  }[],
) {
  return (
    rows?.flatMap(({ leftColumn, rightColumn, leftText, rightText }) => [
      leftText?.trim() ? '' : (leftColumn ?? ''),
      rightText?.trim() ? '' : (rightColumn ?? ''),
    ]) ?? []
  )
}

export function rowTooltipRows(
  row: CSVData['rows'][number],
  rows?: readonly {
    leftColumn?: string
    rightColumn?: string
    leftText?: string
    rightText?: string
  }[],
) {
  const selected = rows?.filter(
    ({ leftColumn, rightColumn, leftText, rightText }) =>
      leftColumn || rightColumn || leftText?.trim() || rightText?.trim(),
  )
  if (!selected?.length) return undefined
  return selected.map(({ leftColumn, rightColumn, leftText, rightText }) => ({
    label: leftText?.trim()
      ? textReplace(leftText, row)
      : leftColumn
        ? row[leftColumn]
        : '',
    value: rightText?.trim()
      ? textReplace(rightText, row)
      : rightColumn
        ? row[rightColumn]
        : undefined,
  }))
}

export function rowTooltipContent(
  row: CSVData['rows'][number],
  options: {
    tooltipTemplate?: string
    tooltipRows?: Parameters<typeof rowTooltipRows>[1]
  },
) {
  return {
    tooltip: rowTooltip(row, options.tooltipTemplate),
    tooltipRows: rowTooltipRows(row, options.tooltipRows),
  }
}

export function requireCsvColumns(csv: CSVData, columns: string[]): void {
  const missing = [
    ...new Set(
      columns.filter((column) => column && !csv.headers.includes(column)),
    ),
  ]
  if (missing.length) throw new Error(`找不到 CSV 欄位：${missing.join('、')}`)
}

export function requiredCell(
  row: CSVData['rows'][number],
  column: string,
  index: number,
) {
  const text = row[column].trim()
  if (!text) throw new Error(`第 ${index + 1} 筆資料的「${column}」為空白。`)
  return text
}

export function numericCell(
  row: CSVData['rows'][number],
  column: string,
  index: number,
) {
  const value = csvNumber.safeParse(row[column])
  if (!value.success)
    throw new Error(`第 ${index + 1} 筆資料的「${column}」須為數字。`)
  return value.data
}
