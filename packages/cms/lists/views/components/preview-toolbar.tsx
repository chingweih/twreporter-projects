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
import type { ComponentProps, ReactNode } from 'react'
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
const { scale } = color
const fadedSlate = (percent: number) =>
  `color-mix(in srgb, ${scale.slate10} ${percent}%, ${color.background.canvas})`

const toolbarClass = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 10,
  '& > div': { display: 'flex', alignItems: 'center', gap: 3 },
})

const widthsClass = css({
  display: 'flex',
  flex: '1 1 480px',
  gap: 2,
  minWidth: 0,
  margin: 0,
  padding: 0,
  overflow: 'hidden',
  border: 0,
  borderRadius: 6,
  '& button': {
    display: 'flex',
    flex: '1 0 auto',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    height: 24,
    paddingInline: 8,
    border: 0,
    backgroundColor: color.background.canvas,
    color: color.foreground.neutralSecondary,
    font: 'inherit',
    fontSize: 12,
    cursor: 'pointer',
    '&:hover': { color: color.foreground.neutral },
    '&:focus-visible': {
      outline: `${tokenSchema.size.alias.focusRing} solid ${tokenSchema.color.alias.focusRing}`,
      outlineOffset: -2,
    },
    '&[aria-pressed=true]': {
      backgroundColor: color.background.surfaceTertiary,
      color: color.foreground.neutral,
    },
  },
  '& small': { fontSize: 8 },
  // The custom width.
  '& > div': {
    display: 'flex',
    alignItems: 'center',
    width: 100,
    borderRadius: 5,
    backgroundColor: fadedSlate(80),
    '& button, & button:hover': {
      paddingInlineEnd: 5,
      backgroundColor: 'transparent',
      color: color.background.surface,
      fontWeight: 500,
    },
  },
  '& label': {
    display: 'flex',
    alignItems: 'center',
    marginInlineEnd: 8,
    paddingInline: 5,
    borderRadius: 5,
    backgroundColor: fadedSlate(60),
    color: scale.slate5,
    fontSize: 8,
    lineHeight: '24px',
  },
  '& input': {
    width: 26,
    padding: 0,
    border: 0,
    outline: 'none',
    appearance: 'textfield',
    background: 'none',
    color: color.background.surface,
    font: 'inherit',
    fontWeight: 600,
    '&::-webkit-inner-spin-button': { appearance: 'none' },
  },
})

const buttonClass = css({
  // Outranks ActionButton's own prominence and state selectors.
  '&&&&': {
    minWidth: 28,
    height: 27,
    paddingInline: 4,
    border: 0,
    backgroundColor: color.background.canvas,
    fontSize: 12,
    fontVariantNumeric: 'tabular-nums',
    '&[data-selected]': {
      backgroundColor: color.background.surfaceTertiary,
      color: color.foreground.neutralEmphasis,
    },
    '&:disabled': { opacity: 0.4 },
  },
})

export const ToolbarButton = (props: ComponentProps<typeof IconButton>) => (
  <IconButton {...props} UNSAFE_className={buttonClass} />
)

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
      <fieldset aria-label="預覽寬度" className={widthsClass}>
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
            title="符合預覽框寬度"
            onClick={() => ui.setViewportWidth(null)}
          >
            自訂
          </button>
          <label>
            <input
              // A new width from outside resets the typed text.
              key={ui.width}
              type="number"
              aria-label="預覽寬度（px）"
              min={MIN_WIDTH}
              max={MAX_WIDTH}
              defaultValue={ui.width}
              onBlur={({ currentTarget: { valueAsNumber } }) => {
                if (!valueAsNumber || valueAsNumber === ui.width) return
                ui.setViewportWidth(
                  Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, valueAsNumber)),
                )
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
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

      <div>
        <ToolbarButton
          label="縮小"
          icon={minusIcon}
          isDisabled={ui.scale <= 0.25}
          onPress={() => ui.update({ zoom: Math.ceil(ui.scale * 4 - 1) / 4 })}
        />
        <TooltipTrigger delay={400}>
          <ActionButton
            aria-label={`縮放 ${Math.round(ui.scale * 100)}%`}
            onPress={() => ui.update({ zoom: ui.zoom === null ? 1 : null })}
            UNSAFE_className={buttonClass}
            UNSAFE_style={{ backgroundColor: 'transparent' }}
          >
            {Math.round(ui.scale * 100)}%
          </ActionButton>
          <Tooltip>{ui.zoom === null ? '縮放至 100%' : '符合預覽框'}</Tooltip>
        </TooltipTrigger>
        <ToolbarButton
          label="放大"
          icon={plusIcon}
          isDisabled={ui.scale >= 1.25}
          onPress={() => ui.update({ zoom: Math.floor(ui.scale * 4 + 1) / 4 })}
        />
      </div>

      {annotation && (
        <div role="toolbar" aria-label="標註工具">
          {ANNOTATION_TOOLS.map(({ id, hotkey }) => {
            const { label, icon } = TOOLS[id]
            const isSelected = annotation.tool === id
            return (
              <ToolbarButton
                key={id}
                label={label}
                tooltip={`${label}${isSelected ? '（Esc 離開）' : ` (${hotkey})`}`}
                icon={icon}
                isSelected={isSelected}
                isDisabled={
                  !annotation.isConnected ||
                  (id === 'erase' && !annotation.draftBounds)
                }
                onPress={() => {
                  annotation.selectTool(isSelected ? null : id)
                  ui.update({ activeThreadId: null, areMarksVisible: true })
                }}
              />
            )
          })}
          <ToolbarButton
            label="復原"
            tooltip="復原（Cmd/Ctrl+Z）"
            icon={undo2Icon}
            isDisabled={!annotation.draftBounds}
            onPress={annotation.undo}
          />
          <ToolbarButton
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
        </div>
      )}

      <div>{children}</div>
    </div>
  )
}
