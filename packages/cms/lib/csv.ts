import Papa from 'papaparse'

export const normalizeCsv = (csv: string) =>
  Papa.unparse(
    Papa.parse<string[]>(csv, { skipEmptyLines: 'greedy' }).data,
  )
