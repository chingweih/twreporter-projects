import { ActionButton, Button } from '@keystar/ui/button'
import { Dialog, DialogTrigger } from '@keystar/ui/dialog'
import { FieldPrimitive } from '@keystar/ui/field'
import { Icon } from '@keystar/ui/icon'
import { plusIcon } from '@keystar/ui/icon/icons/plusIcon'
import { xIcon } from '@keystar/ui/icon/icons/xIcon'
import { HStack, ScrollView, Surface, VStack } from '@keystar/ui/layout'
import { Content } from '@keystar/ui/slots'
import { css, tokenSchema } from '@keystar/ui/style'
import { TextField } from '@keystar/ui/text-field'
import { Heading, Text } from '@keystar/ui/typography'
import type { controller } from '@keystone-6/core/fields/types/json/views'
import type { FieldProps } from '@keystone-6/core/types'
import {
  createColumnHelper,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import Papa from 'papaparse'
import type React from 'react'
import {
  type GraphSources,
  graphSourcesValueSchema,
} from '../../lib/contracts/graph'
import { decodeJson } from '../../lib/json'
import { useGraphicSync } from './use-graphic-sync'

const features = tableFeatures({})
const columnHelper = createColumnHelper<typeof features, string[]>()

const parseCsv = (csv: string) => {
  if (!csv) return [['']]
  const rows = Papa.parse<string[]>(csv).data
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
  source: GraphSources[number]
  onChange?: (source: GraphSources[number]) => void
  onRemove?: () => void
}) {
  const matrix = parseCsv(source.data)
  const columnCount = matrix[0]?.length ?? 1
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
    if (pasted.length === 1 && pasted[0]?.length === 1) return
    event.preventDefault()
    if (pasted.at(-1)?.every((cell) => cell === '')) pasted.pop()
    const height = Math.max(matrix.length, row + pasted.length)
    const width = Math.max(
      columnCount,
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
    ...Array.from({ length: columnCount }, (_, column) =>
      columnHelper.display({ id: String(column) }),
    ),
    columnHelper.display({ id: 'remove-row' }),
  ])

  const table = useTable({ features, columns, data: matrix })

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
            description="Use lowercase words separated by single hyphens."
            isRequired
            isReadOnly={!onChange}
            label="Source ID"
            value={source.id}
            onChange={(value) => onChange?.({ ...source, id: value })}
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
              '& tbody tr:first-child > *': {
                borderTop: `${tokenSchema.size.border.regular} solid ${tokenSchema.color.alias.borderIdle}`,
              },
            })}
          >
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id}>
                  <th
                    scope="row"
                    className={css({ padding: tokenSchema.size.space.regular })}
                  >
                    <Text size="small">{row.index + 1}</Text>
                  </th>
                  {row.getAllCells().map((cell) => {
                    const column = Number(cell.column.id)
                    return (
                      <td key={cell.id}>
                        {cell.column.id === 'remove-row' ? (
                          onChange && (
                            <ActionButton
                              aria-label={`Remove row ${row.index + 1}`}
                              prominence="low"
                              onPress={() =>
                                setMatrix(
                                  matrix.filter(
                                    (_, index) => index !== row.index,
                                  ),
                                )
                              }
                            >
                              <Icon src={xIcon} />
                            </ActionButton>
                          )
                        ) : (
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
                              setCell(row.index, column, event.target.value)
                            }
                            onPaste={(event) => paste(event, row.index, column)}
                          />
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
            {onChange && columnCount > 1 && (
              <tfoot>
                <tr>
                  <td />
                  {table.getAllLeafColumns().map((column, index) => (
                    <td key={column.id}>
                      {column.id !== 'remove-row' && (
                        <ActionButton
                          aria-label={`Remove column ${index + 1}`}
                          prominence="low"
                          onPress={() => removeColumn(index)}
                        >
                          <Icon src={xIcon} />
                        </ActionButton>
                      )}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </ScrollView>
        {onChange && (
          <HStack gap="regular">
            <ActionButton
              onPress={() =>
                setMatrix([
                  ...matrix,
                  Array.from({ length: columnCount }, () => ''),
                ])
              }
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
  itemValue,
  onChange,
  value,
}: FieldProps<typeof controller>) {
  useGraphicSync('sources', { itemValue, onChange })
  const sources = decodeJson(value, graphSourcesValueSchema, [])
  const setSources = (next: GraphSources) => onChange?.(JSON.stringify(next))

  return (
    <FieldPrimitive
      label={field.label}
      description={
        field.description ??
        'Paste CSV or a range copied from Google Sheets into any cell.'
      }
    >
      <DialogTrigger type="modal" isDismissable>
        <ActionButton>
          {onChange ? 'Edit sources' : 'View sources'}
        </ActionButton>
        <Dialog size="large" UNSAFE_style={{ width: '90vw' }}>
          <Heading>{field.label}</Heading>
          <Content>
            <VStack gap="large">
              {sources.map((source, index) => (
                <SourceEditor
                  // biome-ignore lint/suspicious/noArrayIndexKey: Source IDs are editable; positions keep editors mounted while typing.
                  key={index}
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
                    setSources([
                      ...sources,
                      { id: crypto.randomUUID(), data: '' },
                    ])
                  }
                >
                  <Icon src={plusIcon} />
                  <Text>Add source</Text>
                </ActionButton>
              )}
            </VStack>
          </Content>
        </Dialog>
      </DialogTrigger>
    </FieldPrimitive>
  )
}
