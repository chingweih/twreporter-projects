import {
  ANNOTATION_TOOLS,
  type AnnotationController,
} from '@data-reporter/annotation'
import { ActionButton } from '@keystar/ui/button'
import { boxSelectIcon } from '@keystar/ui/icon/icons/boxSelectIcon'
import { eraserIcon } from '@keystar/ui/icon/icons/eraserIcon'
import { eyeIcon } from '@keystar/ui/icon/icons/eyeIcon'
import { eyeOffIcon } from '@keystar/ui/icon/icons/eyeOffIcon'
import { minusIcon } from '@keystar/ui/icon/icons/minusIcon'
import { mousePointer2Icon } from '@keystar/ui/icon/icons/mousePointer2Icon'
import { pencilIcon } from '@keystar/ui/icon/icons/pencilIcon'
import { plusIcon } from '@keystar/ui/icon/icons/plusIcon'
import { undo2Icon } from '@keystar/ui/icon/icons/undo2Icon'
import { css, tokenSchema } from '@keystar/ui/style'
import { Tooltip, TooltipTrigger } from '@keystar/ui/tooltip'
import type { ReactNode } from 'react'
import type { useGraphAnnotationUI } from '../use-graph-annotations'
import { IconButton } from './icon-button'

const WIDTH_PRESETS = [
  { label: '手機', width: 375 },
  { label: '平板', width: 680 },
  { label: '桌機', width: 1440 },
  { label: '4K', width: 1920 },
]
const MIN_WIDTH = 320
const MAX_WIDTH = 2400
const TOOLS = {
  select: { label: '選取元素', icon: mousePointer2Icon },
  region: { label: '框選區域', icon: boxSelectIcon },
  draw: { label: '手繪', icon: pencilIcon },
  erase: { label: '擦除標記', icon: eraserIcon },
}

const { color } = tokenSchema
const toolbarClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 8,
  '& > fieldset:not(:first-child)': {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    minWidth: 0,
    margin: 0,
    border: 0,
    gap: 2,
    padding: 2,
    backgroundColor: color.background.canvas,
    borderRadius: 8,
    '&:last-child': { marginInlineStart: 'auto' },
    '& button': { paddingInline: 5, fontVariantNumeric: 'tabular-nums' },
    '& button[data-selected]:enabled': {
      backgroundColor: color.background.accent,
      borderColor: color.foreground.accent,
      color: color.foreground.accent,
    },
  },
})

const widthsClass = css({
  display: 'flex',
  flex: '1 1 480px',
  flexWrap: 'wrap',
  gap: 4,
  minWidth: 0,
  margin: 0,
  padding: 0,
  border: 0,
  fontSize: 13,
  fontVariantNumeric: 'tabular-nums',
  '& button, & label': {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 34,
    paddingInline: 8,
    border: 0,
    borderRadius: 6,
    backgroundColor: color.background.canvas,
    color: color.foreground.neutral,
    font: 'inherit',
    whiteSpace: 'nowrap',
  },
  '& button': {
    flex: '1 0 auto',
    cursor: 'pointer',
    '&:hover': { backgroundColor: color.alias.backgroundHovered },
    '&[aria-pressed=true]': {
      backgroundColor: color.background.accent,
      color: color.foreground.accent,
      fontWeight: 600,
    },
  },
  '& button:focus-visible, & label:focus-within': {
    outline: `2px solid ${color.alias.focusRing}`,
    outlineOffset: -2,
  },
  '& small': { fontSize: 11 },
  '& > div': { display: 'flex', flex: '1 0 auto', gap: 4 },
  '& label': {
    gap: 3,
    fontSize: 12,
    color: color.foreground.neutralSecondary,
    boxShadow: `inset 0 0 0 1px ${color.border.neutral}`,
  },
  '& input': {
    width: '4.5ch',
    padding: 0,
    border: 0,
    outline: 'none',
    appearance: 'textfield',
    background: 'none',
    color: color.foreground.neutralEmphasis,
    font: 'inherit',
    fontSize: 13,
    textAlign: 'end',
    '&::-webkit-inner-spin-button': { appearance: 'none' },
  },
})

export function PreviewToolbar({
  ui,
  annotation,
  hasThreads,
  children,
}: {
  ui: ReturnType<typeof useGraphAnnotationUI>
  annotation: AnnotationController | undefined
  hasThreads: boolean
  children: ReactNode
}) {
  return (
    <div className={toolbarClass}>
      <fieldset
        aria-label="預覽寬度"
        className={widthsClass}
        disabled={annotation?.isSubmitting}
      >
        {WIDTH_PRESETS.map(({ label, width }) => (
          <button
            key={label}
            type="button"
            aria-pressed={ui.viewportWidth === width}
            onClick={() => ui.setViewportWidth(width)}
          >
            {label}
            <small>{width}px</small>
          </button>
        ))}
        <div>
          <button
            type="button"
            aria-pressed={ui.viewportWidth === null}
            title="符合預覽框寬度"
            onClick={() => ui.setViewportWidth(null)}
          >
            自動
          </button>
          <label>
            <input
              // A new width from outside resets the typed text.
              key={ui.width}
              type="number"
              aria-label="自訂預覽寬度（px）"
              onFocus={(event) => event.currentTarget.select()}
              min={MIN_WIDTH}
              max={MAX_WIDTH}
              defaultValue={ui.width}
              onBlur={({ currentTarget }) => {
                const width = Math.round(currentTarget.valueAsNumber)
                const next =
                  width && width !== ui.width
                    ? Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width))
                    : ui.width
                currentTarget.valueAsNumber = next
                if (next !== ui.width) ui.setViewportWidth(next)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.stopPropagation()
                  event.currentTarget.valueAsNumber = ui.width
                } else if (event.key !== 'Enter') return
                event.preventDefault()
                event.currentTarget.blur()
              }}
            />
            px
          </label>
        </div>
      </fieldset>

      <fieldset aria-label="預覽縮放">
        <IconButton
          label="縮小"
          icon={minusIcon}
          isDisabled={ui.scale <= 0.25}
          onPress={() => ui.update({ zoom: Math.ceil(ui.scale * 4 - 1) / 4 })}
        />
        <TooltipTrigger delay={400}>
          <ActionButton
            aria-label={`目前縮放 ${Math.round(ui.scale * 100)}%，${ui.zoom === null ? '縮放至 100%' : '符合預覽框'}`}
            onPress={() => ui.update({ zoom: ui.zoom === null ? 1 : null })}
            prominence="low"
          >
            {Math.round(ui.scale * 100)}%
          </ActionButton>
          <Tooltip>{ui.zoom === null ? '縮放至 100%' : '符合預覽框'}</Tooltip>
        </TooltipTrigger>
        <IconButton
          label="放大"
          icon={plusIcon}
          isDisabled={ui.scale >= 1.25}
          onPress={() => ui.update({ zoom: Math.floor(ui.scale * 4 + 1) / 4 })}
        />
      </fieldset>

      {annotation && (
        <fieldset aria-label="標註工具">
          {ANNOTATION_TOOLS.map(({ id, hotkey }) => {
            const { label, icon } = TOOLS[id]
            const isSelected = annotation.tool === id
            return (
              <IconButton
                key={id}
                label={label}
                tooltip={
                  isSelected
                    ? `${label}（Esc 離開）`
                    : annotation.tool
                      ? `${label}（${hotkey}）`
                      : id === 'select'
                        ? '選取元素，按住 Shift 可多選'
                        : label
                }
                icon={icon}
                isSelected={isSelected}
                isDisabled={
                  !annotation.isConnected ||
                  annotation.restoreWidth !== null ||
                  annotation.isSubmitting ||
                  (id === 'erase' && !annotation.draftBounds && !isSelected)
                }
                onPress={() => {
                  annotation.selectTool(isSelected ? null : id)
                  ui.update({ activeThreadId: null, areMarksVisible: true })
                }}
              />
            )
          })}
          <IconButton
            label="復原"
            tooltip="復原（Cmd/Ctrl+Z）"
            icon={undo2Icon}
            isDisabled={annotation.isSubmitting || !annotation.draftBounds}
            onPress={annotation.undo}
          />
          <IconButton
            label={ui.areMarksVisible ? '隱藏標註' : '顯示標註'}
            icon={ui.areMarksVisible ? eyeIcon : eyeOffIcon}
            isDisabled={!hasThreads}
            onPress={() =>
              ui.update({
                activeThreadId: null,
                areMarksVisible: !ui.areMarksVisible,
              })
            }
          />
        </fieldset>
      )}

      <fieldset aria-label="預覽網址與載入">{children}</fieldset>
    </div>
  )
}
