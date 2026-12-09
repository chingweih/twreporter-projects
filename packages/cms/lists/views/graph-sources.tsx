import { ActionButton, Button } from '@keystar/ui/button'
import { Dialog, DialogTrigger, useDialogContainer } from '@keystar/ui/dialog'
import { FieldPrimitive } from '@keystar/ui/field'
import { Icon } from '@keystar/ui/icon'
import { plusIcon } from '@keystar/ui/icon/icons/plusIcon'
import { HStack, VStack } from '@keystar/ui/layout'
import { Content, Footer } from '@keystar/ui/slots'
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
    <VStack gap="medium" minWidth={0}>
      <HStack alignItems="end" justifyContent="space-between" gap="regular">
        <TextField
          isRequired
          isReadOnly={!onChange}
          label="資料 ID"
          value={source.id}
          onChange={(value) => onChange?.({ ...source, id: value })}
        />
        {onRemove && (
          <Button prominence="low" tone="critical" onPress={onRemove}>
            移除資料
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
        <HStack
          gap="regular"
          alignItems="center"
          justifyContent="space-between"
        >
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
              <Text>新增列</Text>
            </ActionButton>
            <ActionButton
              onPress={() => setMatrix(matrix.map((row) => [...row, '']))}
            >
              <Icon src={plusIcon} />
              <Text>新增欄</Text>
            </ActionButton>
          </HStack>
          <Text size="small" color="neutralSecondary">
            可在任一儲存格貼上 CSV 或 Google Sheets 資料
          </Text>
        </HStack>
      )}
    </VStack>
  )
}

function SourcesDialog({
  title,
  sources,
  activeSource,
  setActiveSource,
  dialogRef,
  commitCell,
  onChange,
  setSources,
}: {
  title: string
  sources: GraphSources
  activeSource: number
  setActiveSource: (next: number) => void
  dialogRef: React.RefObject<HTMLDivElement | null>
  commitCell: () => void
  onChange?: (next: string) => void
  setSources: (next: GraphSources) => void
}) {
  const { dismiss } = useDialogContainer()
  return (
    <Dialog
      ref={dialogRef}
      size="large"
      UNSAFE_style={{
        width: '90vw',
        backgroundColor: tokenSchema.color.background.surface,
      }}
    >
      <Heading>{title}</Heading>
      <Content>
        <VStack gap="medium">
          <HStack justifyContent="end">
            {onChange && (
              <ActionButton
                onPress={() => {
                  commitCell()
                  const ids = new Set(sources.map(({ id }) => id))
                  let next = sources.length + 1
                  while (ids.has(`source-${next}`)) next++
                  setSources([...sources, { id: `source-${next}`, data: '' }])
                  setActiveSource(sources.length)
                }}
              >
                <Icon src={plusIcon} />
                <Text>新增資料</Text>
              </ActionButton>
            )}
          </HStack>
          {sources.length > 0 && (
            <Tabs
              aria-label="CSV 資料"
              selectedKey={String(Math.min(activeSource, sources.length - 1))}
              onSelectionChange={(key) => {
                commitCell()
                setActiveSource(Number(key))
              }}
            >
              <TabList>
                {sources.map((source, index) => (
                  <Item key={String(index)}>
                    {source.id || `資料 ${index + 1}`}
                  </Item>
                ))}
              </TabList>
              <TabPanels
                UNSAFE_style={{ paddingTop: tokenSchema.size.space.medium }}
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
        </VStack>
      </Content>
      <Footer>
        <HStack justifyContent="end" width="100%">
          <Button
            prominence="high"
            onPress={() => {
              commitCell()
              dismiss()
            }}
          >
            完成
          </Button>
        </HStack>
      </Footer>
    </Dialog>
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
    <FieldPrimitive label={field.label} description={field.description}>
      <DialogTrigger
        type="modal"
        isDismissable
        onOpenChange={(open) => {
          if (!open) commitCell()
        }}
      >
        <ActionButton alignSelf="start">
          {onChange ? '編輯資料' : '檢視資料'}
        </ActionButton>
        <SourcesDialog
          title={field.label}
          sources={sources}
          activeSource={activeSource}
          setActiveSource={setActiveSource}
          dialogRef={dialogRef}
          commitCell={commitCell}
          onChange={onChange}
          setSources={setSources}
        />
      </DialogTrigger>
    </FieldPrimitive>
  )
}
