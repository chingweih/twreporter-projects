import Papa from 'papaparse'

export const normalizeCsv = (csv: string) =>
  Papa.unparse(Papa.parse<string[]>(csv, { skipEmptyLines: 'greedy' }).data)

export function createCsvSuggestions(source: string) {
  const options = { header: true, skipEmptyLines: 'greedy' } as const
  const columns =
    Papa.parse(source, { ...options, preview: 1 }).meta.fields ?? []
  let rows: Record<string, string>[] | undefined
  const cache = new Map<string, string[]>()

  return {
    // RJSF ignores function changes when comparing formContext.
    source,
    columns,
    values(column: string) {
      if (!columns.includes(column)) return []
      const cached = cache.get(column)
      if (cached) return cached

      rows ??= Papa.parse<Record<string, string>>(source, options).data
      const values = new Set<string>()
      for (const row of rows) {
        const cell = row[column]
        const value = typeof cell === 'string' ? cell.trim() : ''
        if (value) values.add(value)
      }
      const hints = [...values]
      cache.set(column, hints)
      return hints
    },
  }
}
