import { ActionButton, Button } from '@keystar/ui/button'
import { Dialog, DialogTrigger } from '@keystar/ui/dialog'
import { FieldPrimitive } from '@keystar/ui/field'
import { Icon } from '@keystar/ui/icon'
import { plusIcon } from '@keystar/ui/icon/icons/plusIcon'
import { HStack, Surface, VStack } from '@keystar/ui/layout'
import { Content } from '@keystar/ui/slots'
import { tokenSchema } from '@keystar/ui/style'
import { Item, TabList, TabPanels, Tabs } from '@keystar/ui/tabs'
import { TextField } from '@keystar/ui/text-field'
import { Heading, Text } from '@keystar/ui/typography'
import type { controller } from '@keystone-6/core/fields/types/json/views'
import type { FieldProps } from '@keystone-6/core/types'
import Papa from 'papaparse'
import type React from 'react'
import { useMemo, useRef, useState } from 'react'
import {
  type GraphSources,
  graphSourcesValueSchema,
} from '../../lib/contracts/graph'
import { decodeJson } from '../../lib/json'
import { SourceTable } from './components/source-table'
import { useGraphicSync } from './use-graphic-sync'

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
  const matrix = useMemo(() => parseCsv(source.data), [source.data])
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
    event: React.ClipboardEvent<HTMLTextAreaElement>,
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
    return pasted[0]?.[0] ?? ''
  }
  const removeColumn = (column: number) =>
    setMatrix(matrix.map((row) => row.filter((_, index) => index !== column)))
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
        <SourceTable
          rows={matrix}
          onCellCommit={onChange && setCell}
          onPaste={paste}
          onRemoveRow={
            onChange &&
            ((row) => setMatrix(matrix.filter((_, index) => index !== row)))
          }
          onRemoveColumn={onChange && removeColumn}
        />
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
  // IDs are editable, so tab selection uses the source position.
  const [activeSource, setActiveSource] = useState(0)
  const dialogRef = useRef<HTMLDivElement>(null)
  const commitCell = () =>
    dialogRef.current
      ?.querySelector<HTMLTextAreaElement>('textarea:focus')
      ?.blur()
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
      <DialogTrigger
        type="modal"
        isDismissable
        onOpenChange={(open) => {
          if (!open) commitCell()
        }}
      >
        <ActionButton>
          {onChange ? 'Edit sources' : 'View sources'}
        </ActionButton>
        <Dialog ref={dialogRef} size="large" UNSAFE_style={{ width: '90vw' }}>
          <Heading>{field.label}</Heading>
          <Content>
            <VStack gap="large">
              {sources.length > 0 && (
                <Tabs
                  aria-label="CSV sources"
                  selectedKey={String(
                    Math.min(activeSource, sources.length - 1),
                  )}
                  onSelectionChange={(key) => {
                    commitCell()
                    setActiveSource(Number(key))
                  }}
                >
                  <TabList>
                    {sources.map((source, index) => (
                      <Item key={String(index)}>
                        {source.id || `Source ${index + 1}`}
                      </Item>
                    ))}
                  </TabList>
                  <TabPanels
                    UNSAFE_style={{ paddingTop: tokenSchema.size.space.large }}
                  >
                    {sources.map((source, index) => (
                      <Item key={String(index)}>
                        <SourceEditor
                          source={source}
                          onChange={
                            onChange &&
                            ((next) =>
                              setSources(
                                sources.map((item, i) =>
                                  i === index ? next : item,
                                ),
                              ))
                          }
                          onRemove={
                            onChange &&
                            (() => {
                              setSources(sources.filter((_, i) => i !== index))
                              setActiveSource(Math.max(0, index - 1))
                            })
                          }
                        />
                      </Item>
                    ))}
                  </TabPanels>
                </Tabs>
              )}
              {onChange && (
                <ActionButton
                  alignSelf="start"
                  onPress={() => {
                    setSources([
                      ...sources,
                      { id: crypto.randomUUID(), data: '' },
                    ])
                    setActiveSource(sources.length)
                  }}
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
