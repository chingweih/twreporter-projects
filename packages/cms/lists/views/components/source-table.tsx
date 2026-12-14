import { ActionButton } from '@keystar/ui/button'
import { Icon } from '@keystar/ui/icon'
import { xIcon } from '@keystar/ui/icon/icons/xIcon'
import { css, tokenSchema } from '@keystar/ui/style'
import { Text } from '@keystar/ui/typography'
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual'
import { type ClipboardEvent, Fragment, useRef, useState } from 'react'

function SourceCell({
  value,
  row,
  column,
  onCommit,
  onPaste,
  onFocus,
  onBlur,
}: {
  value: string
  row: number
  column: number
  onCommit?: (value: string) => void
  onPaste: (event: ClipboardEvent<HTMLTextAreaElement>) => string | undefined
  onFocus: () => void
  onBlur: () => void
}) {
  const [draft, setDraft] = useState<string | null>(null)

  return (
    <textarea
      aria-label={`${row === 0 ? '標題列' : `第 ${row} 列`}第 ${column + 1} 欄`}
      className={css({
        background: 'transparent',
        border: 0,
        boxSizing: 'border-box',
        color: 'inherit',
        display: 'block',
        font: 'inherit',
        height: 40,
        minWidth: 160,
        outline: 0,
        padding: tokenSchema.size.space.regular,
        resize: 'none',
        width: '100%',
        '&:focus': {
          boxShadow: `inset 0 0 0 2px ${tokenSchema.color.alias.focusRing}`,
        },
      })}
      disabled={!onCommit}
      rows={1}
      value={draft ?? value}
      onFocus={() => {
        setDraft(value)
        onFocus()
      }}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={(event) => {
        if (event.currentTarget.value !== value)
          onCommit?.(event.currentTarget.value)
        setDraft(null)
        onBlur()
      }}
      onKeyDown={(event) => {
        const composing =
          event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229
        if (event.key === 'Enter' && !event.shiftKey && !composing) {
          event.preventDefault()
          event.currentTarget.blur()
        }
      }}
      onPaste={(event) => {
        const pasted = onPaste(event)
        if (pasted !== undefined) setDraft(pasted)
      }}
    />
  )
}

export function SourceTable({
  rows,
  onCellCommit,
  onPaste,
  onRemoveRow,
  onRemoveColumn,
}: {
  rows: string[][]
  onCellCommit?: (row: number, column: number, value: string) => void
  onPaste: (
    event: ClipboardEvent<HTMLTextAreaElement>,
    row: number,
    column: number,
  ) => string | undefined
  onRemoveRow?: (row: number) => void
  onRemoveColumn?: (column: number) => void
}) {
  'use no memo'

  const scrollRef = useRef<HTMLDivElement>(null)
  const [focusedRow, setFocusedRow] = useState<number | null>(null)
  const columnCount = rows[0]?.length ?? 1
  // biome-ignore lint/nursery/useReactCompiler: The component opts out above because TanStack Virtual has mutable instance state.
  const virtualizer = useVirtualizer<HTMLDivElement, HTMLTableRowElement>({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 42,
    overscan: 5,
    useFlushSync: false,
    rangeExtractor: (range) => {
      const indexes = defaultRangeExtractor(range)
      if (rows.length > 0 && !indexes.includes(0)) indexes.unshift(0)
      if (
        focusedRow !== null &&
        focusedRow < rows.length &&
        !indexes.includes(focusedRow)
      )
        indexes.push(focusedRow)
      return indexes.sort((a, b) => a - b)
    },
  })
  const virtualRows = virtualizer.getVirtualItems()
  const bottomSpace =
    virtualizer.getTotalSize() - (virtualRows.at(-1)?.end ?? 0)

  return (
    <div
      ref={scrollRef}
      className={css({
        maxHeight: 'clamp(220px, 42vh, 380px)',
        overflow: 'auto',
        scrollbarWidth: 'thin',
        scrollbarColor: `${tokenSchema.color.alias.borderIdle} transparent`,
      })}
    >
      <table
        aria-rowcount={rows.length}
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
          '& tr[data-index="0"] > *': {
            position: 'sticky',
            top: 0,
            zIndex: 1,
            backgroundColor: tokenSchema.color.background.surfaceSecondary,
            fontWeight: tokenSchema.typography.fontWeight.semibold,
          },
          '& thead th': {
            borderTop: `${tokenSchema.size.border.regular} solid ${tokenSchema.color.alias.borderIdle}`,
            padding: '2px 6px',
          },
        })}
      >
        {onRemoveColumn && columnCount > 1 && (
          <thead>
            <tr>
              <th aria-label="列" />
              {Array.from({ length: columnCount }, (_, column) => (
                <th key={String(column)}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 4,
                    }}
                  >
                    <Text size="small" color="neutralSecondary">
                      第 {column + 1} 欄
                    </Text>
                    <ActionButton
                      aria-label={`移除第 ${column + 1} 欄`}
                      prominence="low"
                      onPress={() => onRemoveColumn(column)}
                    >
                      <Icon src={xIcon} />
                    </ActionButton>
                  </div>
                </th>
              ))}
              <th aria-label="操作" />
            </tr>
          </thead>
        )}
        <tbody>
          {virtualRows.map((virtualRow, index) => {
            const cells = rows[virtualRow.index]
            if (!cells) return null
            const topSpace =
              virtualRow.start - (virtualRows[index - 1]?.end ?? 0)
            return (
              <Fragment key={virtualRow.key}>
                {topSpace > 0 && (
                  <tr>
                    <td
                      aria-hidden="true"
                      colSpan={columnCount + 2}
                      style={{ height: topSpace, padding: 0, border: 0 }}
                    />
                  </tr>
                )}
                <tr
                  data-index={virtualRow.index}
                  aria-rowindex={virtualRow.index + 1}
                  ref={virtualizer.measureElement}
                >
                  <th
                    scope="row"
                    className={css({
                      minWidth: 56,
                      padding: tokenSchema.size.space.regular,
                    })}
                  >
                    <Text size="small" color="neutralSecondary">
                      {virtualRow.index === 0 ? '標題列' : virtualRow.index}
                    </Text>
                  </th>
                  {cells.map((value, column) => (
                    <td key={String(column)} style={{ padding: 0 }}>
                      <SourceCell
                        value={value}
                        row={virtualRow.index}
                        column={column}
                        onCommit={
                          onCellCommit &&
                          ((next) =>
                            onCellCommit(virtualRow.index, column, next))
                        }
                        onPaste={(event) =>
                          onPaste(event, virtualRow.index, column)
                        }
                        onFocus={() => setFocusedRow(virtualRow.index)}
                        onBlur={() => setFocusedRow(null)}
                      />
                    </td>
                  ))}
                  <td>
                    {onRemoveRow && virtualRow.index > 0 && (
                      <ActionButton
                        aria-label={`移除第 ${virtualRow.index} 列`}
                        prominence="low"
                        onPress={() => onRemoveRow(virtualRow.index)}
                      >
                        <Icon src={xIcon} />
                      </ActionButton>
                    )}
                  </td>
                </tr>
              </Fragment>
            )
          })}
          {bottomSpace > 0 && (
            <tr>
              <td
                aria-hidden="true"
                colSpan={columnCount + 2}
                style={{ height: bottomSpace, padding: 0, border: 0 }}
              />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
