import type { FieldProps } from '@keystone-6/core/types'
import type { controller } from '@keystone-6/core/fields/types/json/views'
import { createColumnHelper, tableFeatures, useTable } from '@tanstack/react-table'
import Papa from 'papaparse'
import React, { useMemo } from 'react'
import type { Lists } from '../../generated/keystone/types'
import { parse } from '../../lib/parser'

const features = tableFeatures({})
const columnHelper = createColumnHelper<typeof features, string[]>()

const parseSources = (value: string) => {
  const sources: Lists.Graph.Item['sources'] = parse(value, JSON.parse, [])
  if (!Array.isArray(sources)) return []
  return sources.flatMap(source => {
    if (!source || typeof source !== 'object' || Array.isArray(source) || typeof source.data !== 'string') return []
    return [{ id: typeof source.id === 'string' ? source.id : undefined, data: source.data }]
  })
}

const parseCsv = (csv: string) => {
  if (!csv) return [['']]
  const rows = parse(csv, value => Papa.parse<string[]>(value).data, [['']])
  const width = Math.max(...rows.map(row => row.length))
  return rows.map(row => Array.from({ length: width }, (_, index) => row[index] ?? ''))
}

function SourceEditor({
  source,
  onChange,
  onRemove,
}: {
  source: ReturnType<typeof parseSources>[number]
  onChange?: (source: ReturnType<typeof parseSources>[number]) => void
  onRemove?: () => void
}) {
  const matrix = parseCsv(source.data)
  const headers = matrix[0]
  const rows = matrix.slice(1)
  const setMatrix = (next: string[][]) => onChange?.({ ...source, data: Papa.unparse(next) })
  const setCell = (row: number, column: number, value: string) => {
    setMatrix(matrix.map((values, index) => index === row
      ? values.map((cell, cellIndex) => cellIndex === column ? value : cell)
      : values))
  }
  const removeColumn = (column: number) => setMatrix(matrix.map(row => row.filter((_, index) => index !== column)))
  const columns = useMemo(() => columnHelper.columns([
    ...headers.map((header, column) => columnHelper.display({
      id: String(column),
      header: () => (
        <span>
          <input
            disabled={!onChange}
            value={header}
            placeholder={`Column ${column + 1}`}
            onChange={event => setCell(0, column, event.target.value)}
          />
          {onChange && headers.length > 1 && (
            <button type="button" onClick={() => removeColumn(column)}>×</button>
          )}
        </span>
      ),
      cell: ({ row }) => (
        <input
          disabled={!onChange}
          value={row.original[column]}
          onChange={event => setCell(row.index + 1, column, event.target.value)}
        />
      ),
    })),
    columnHelper.display({
      id: 'remove-row',
      cell: ({ row }) => onChange && (
        <button type="button" onClick={() => setMatrix(matrix.filter((_, index) => index !== row.index + 1))}>×</button>
      ),
    }),
  ]), [headers, matrix, onChange])
  const table = useTable({ features, columns, data: rows })

  return (
    <section style={{ marginBlock: 16 }}>
      <input
        disabled={!onChange}
        value={source.id ?? ''}
        placeholder="Source ID (optional)"
        onChange={event => onChange?.({ ...source, id: event.target.value || undefined })}
      />
      {onRemove && <button type="button" onClick={onRemove}>Remove source</button>}
      <table style={{ borderCollapse: 'collapse', marginBlock: 8 }}>
        <thead>
          {table.getHeaderGroups().map(group => (
            <tr key={group.id}>
              {group.headers.map(header => <th key={header.id}><table.FlexRender header={header} /></th>)}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map(row => (
            <tr key={row.id}>
              {row.getAllCells().map(cell => <td key={cell.id}><table.FlexRender cell={cell} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {onChange && (
        <>
          <button type="button" onClick={() => setMatrix([...matrix, headers.map(() => '')])}>Add row</button>
          <button type="button" onClick={() => setMatrix(matrix.map(row => [...row, '']))}>Add column</button>
        </>
      )}
    </section>
  )
}

export function Field({ field, onChange, value }: FieldProps<typeof controller>) {
  const sources = parseSources(value)
  const setSources = (next: ReturnType<typeof parseSources>) => onChange?.(JSON.stringify(next))

  return (
    <div>
      <label>{field.label}</label>
      {sources.map((source, index) => (
        <SourceEditor
          key={index}
          source={source}
          onChange={onChange && (next => setSources(sources.map((item, i) => i === index ? next : item)))}
          onRemove={onChange && (() => setSources(sources.filter((_, i) => i !== index)))}
        />
      ))}
      {onChange && <button type="button" onClick={() => setSources([...sources, { id: undefined, data: '' }])}>Add source</button>}
    </div>
  )
}
