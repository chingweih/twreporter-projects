import { ActionButton, Button } from '@keystar/ui/button'
import { FieldPrimitive } from '@keystar/ui/field'
import { Icon } from '@keystar/ui/icon'
import { plusIcon } from '@keystar/ui/icon/icons/plusIcon'
import { xIcon } from '@keystar/ui/icon/icons/xIcon'
import { HStack, ScrollView, Surface, VStack } from '@keystar/ui/layout'
import { css, tokenSchema } from '@keystar/ui/style'
import { TextField } from '@keystar/ui/text-field'
import { Text } from '@keystar/ui/typography'
import type { controller } from '@keystone-6/core/fields/types/json/views'
import type { FieldProps } from '@keystone-6/core/types'
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import Papa from 'papaparse'
import type React from 'react'
import type { Lists } from '../../generated/keystone/types'
import { parse } from '../../lib/parser'

const features = tableFeatures({})
const columnHelper = createColumnHelper<typeof features, string[]>()

const parseSources = (value: string) => {
  const sources: Lists.Graph.Item['sources'] = parse(value, JSON.parse, [])
  if (!Array.isArray(sources)) return []
  return sources.flatMap((source) => {
    if (
      !source ||
      typeof source !== 'object' ||
      Array.isArray(source) ||
      typeof source.data !== 'string'
    )
      return []
    return [
      {
        id: typeof source.id === 'string' ? source.id : undefined,
        data: source.data,
      },
    ]
  })
}

const parseCsv = (csv: string) => {
  if (!csv) return [['']]
  const rows = parse(csv, (value) => Papa.parse<string[]>(value).data, [['']])
  const width = Math.max(...rows.map((row) => row.length))
  return rows.map((row) =>
    Array.from({ length: width }, (_, index) => row[index] ?? ''),
  )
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
  const setMatrix = (next: string[][]) =>
    onChange?.({ ...source, data: Papa.unparse(next) })
  const setCell = (row: number, column: number, value: string) => {
    setMatrix(
      matrix.map((values, index) =>
        index === row
          ? values.map((cell, cellIndex) =>
              cellIndex === column ? value : cell,
            )
          : values,
      ),
    )
  }
  const paste = (
    event: React.ClipboardEvent<HTMLInputElement>,
    row: number,
    column: number,
  ) => {
    const pasted = Papa.parse<string[]>(
      event.clipboardData.getData('text/plain'),
    ).data
    if (pasted.length === 1 && pasted[0].length === 1) return
    event.preventDefault()
    if (pasted.at(-1)?.every((cell) => cell === '')) pasted.pop()
    const height = Math.max(matrix.length, row + pasted.length)
    const width = Math.max(
      headers.length,
      column + Math.max(...pasted.map((values) => values.length)),
    )
    setMatrix(
      Array.from({ length: height }, (_, rowIndex) =>
        Array.from(
          { length: width },
          (_, columnIndex) =>
            pasted[rowIndex - row]?.[columnIndex - column] ??
            matrix[rowIndex]?.[columnIndex] ??
            '',
        ),
      ),
    )
  }
  const removeColumn = (column: number) =>
    setMatrix(matrix.map((row) => row.filter((_, index) => index !== column)))
  const columns = columnHelper.columns([
        ...headers.map((header, column) =>
          columnHelper.display({
            id: String(column),
            header: () => (
              <HStack alignItems="center" gap="small">
                <input
                  className={css({
                    background: 'transparent',
                    border: 0,
                    color: 'inherit',
                    font: 'inherit',
                    fontWeight: 'inherit',
                    minWidth: 120,
                    outline: 0,
                    padding: tokenSchema.size.space.small,
                  })}
                  disabled={!onChange}
                  value={header}
                  placeholder={`Column ${column + 1}`}
                  onChange={(event) => setCell(0, column, event.target.value)}
                  onPaste={(event) => paste(event, 0, column)}
                />
                {onChange && headers.length > 1 && (
                  <ActionButton
                    aria-label={`Remove column ${column + 1}`}
                    prominence="low"
                    onPress={() => removeColumn(column)}
                  >
                    <Icon src={xIcon} />
                  </ActionButton>
                )}
              </HStack>
            ),
            cell: ({ row }) => (
              <input
                className={css({
                  background: 'transparent',
                  border: 0,
                  boxSizing: 'border-box',
                  color: 'inherit',
                  font: 'inherit',
                  minWidth: 160,
                  outline: 0,
                  padding: tokenSchema.size.space.regular,
                  width: '100%',
                  '&:focus': {
                    boxShadow: `inset 0 0 0 2px ${tokenSchema.color.alias.focusRing}`,
                  },
                })}
                disabled={!onChange}
                value={row.original[column]}
                onChange={(event) =>
                  setCell(row.index + 1, column, event.target.value)
                }
                onPaste={(event) => paste(event, row.index + 1, column)}
              />
            ),
          }),
        ),
        columnHelper.display({
          id: 'remove-row',
          cell: ({ row }) =>
            onChange && (
              <ActionButton
                aria-label={`Remove row ${row.index + 1}`}
                prominence="low"
                onPress={() =>
                  setMatrix(
                    matrix.filter((_, index) => index !== row.index + 1),
                  )
                }
              >
                <Icon src={xIcon} />
              </ActionButton>
            ),
        }),
      ])

  const table = useTable({ features, columns, data: rows })

  return (
    <Surface
      border="neutral"
      borderRadius="medium"
      minWidth={0}
      padding="large"
    >
      <VStack gap="large" minWidth={0}>
        <HStack alignItems="end" justifyContent="space-between">
          <TextField
            description="Optional"
            isReadOnly={!onChange}
            label="Source ID"
            value={source.id ?? ''}
            onChange={(value) =>
              onChange?.({ ...source, id: value || undefined })
            }
          />
          {onRemove && (
            <Button prominence="low" tone="critical" onPress={onRemove}>
              Remove source
            </Button>
          )}
        </HStack>
        <ScrollView direction="horizontal" maxWidth="100%">
          <table
            className={css({
              borderCollapse: 'separate',
              borderSpacing: 0,
              minWidth: '100%',
              '& th, & td': {
                borderBottom: `${tokenSchema.size.border.regular} solid ${tokenSchema.color.alias.borderIdle}`,
                borderRight: `${tokenSchema.size.border.regular} solid ${tokenSchema.color.alias.borderIdle}`,
              },
              '& th': {
                backgroundColor: tokenSchema.color.background.surfaceSecondary,
                textAlign: 'left',
              },
              '& tr > :first-child': {
                borderLeft: `${tokenSchema.size.border.regular} solid ${tokenSchema.color.alias.borderIdle}`,
              },
              '& thead th': {
                borderTop: `${tokenSchema.size.border.regular} solid ${tokenSchema.color.alias.borderIdle}`,
              },
            })}
          >
            <thead>
              {table.getHeaderGroups().map((group) => (
                <tr key={group.id}>
                  <th
                    className={css({
                      minWidth: 40,
                      padding: tokenSchema.size.space.small,
                    })}
                  >
                    <Text size="small">#</Text>
                  </th>
                  {group.headers.map((header) => (
                    <th key={header.id}>
                      <table.FlexRender header={header} />
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id}>
                  <th
                    className={css({ padding: tokenSchema.size.space.regular })}
                  >
                    <Text size="small">{row.index + 1}</Text>
                  </th>
                  {row.getAllCells().map((cell) => (
                    <td key={cell.id}>
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollView>
        {onChange && (
          <HStack gap="regular">
            <ActionButton
              onPress={() => setMatrix([...matrix, headers.map(() => '')])}
            >
              <Icon src={plusIcon} />
              <Text>Add row</Text>
            </ActionButton>
            <ActionButton
              onPress={() => setMatrix(matrix.map((row) => [...row, '']))}
            >
              <Icon src={plusIcon} />
              <Text>Add column</Text>
            </ActionButton>
          </HStack>
        )}
      </VStack>
    </Surface>
  )
}

export function Field({
  field,
  onChange,
  value,
}: FieldProps<typeof controller>) {
  const sources = parseSources(value)
  const setSources = (next: ReturnType<typeof parseSources>) =>
    onChange?.(JSON.stringify(next))

  return (
    <FieldPrimitive
      label={field.label}
      description={
        field.description ??
        'Paste CSV or a range copied from Google Sheets into any cell.'
      }
    >
      <VStack gap="large">
        {sources.map((source, index) => (
          <SourceEditor
            key={source.id}
            source={source}
            onChange={
              onChange &&
              ((next) =>
                setSources(
                  sources.map((item, i) => (i === index ? next : item)),
                ))
            }
            onRemove={
              onChange &&
              (() => setSources(sources.filter((_, i) => i !== index)))
            }
          />
        ))}
        {onChange && (
          <ActionButton
            alignSelf="start"
            onPress={() =>
              setSources([...sources, { id: undefined, data: '' }])
            }
          >
            <Icon src={plusIcon} />
            <Text>Add source</Text>
          </ActionButton>
        )}
      </VStack>
    </FieldPrimitive>
  )
}
