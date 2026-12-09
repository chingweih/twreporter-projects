import type { AnnotationController } from '@data-reporter/annotation'
import {
  ActionButton,
  actionButtonClassList,
  ToggleButton,
} from '@keystar/ui/button'
import { Icon } from '@keystar/ui/icon'
import { boxSelectIcon } from '@keystar/ui/icon/icons/boxSelectIcon'
import { eraserIcon } from '@keystar/ui/icon/icons/eraserIcon'
import { eyeIcon } from '@keystar/ui/icon/icons/eyeIcon'
import { eyeOffIcon } from '@keystar/ui/icon/icons/eyeOffIcon'
import { link2Icon } from '@keystar/ui/icon/icons/link2Icon'
import { minusIcon } from '@keystar/ui/icon/icons/minusIcon'
import { mousePointer2Icon } from '@keystar/ui/icon/icons/mousePointer2Icon'
import { pencilIcon } from '@keystar/ui/icon/icons/pencilIcon'
import { plusIcon } from '@keystar/ui/icon/icons/plusIcon'
import { rotateCcwIcon } from '@keystar/ui/icon/icons/rotateCcwIcon'
import { undo2Icon } from '@keystar/ui/icon/icons/undo2Icon'
import { css, tokenSchema } from '@keystar/ui/style'
import { Tooltip, TooltipTrigger } from '@keystar/ui/tooltip'
import { type ComponentProps, useState } from 'react'

const WIDTH_PRESETS = [
  { label: '手機', width: 375 },
  { label: '平板', width: 680 },
  { label: '桌機', width: 1440 },
  { label: '4K', width: 1920 },
] as const

const MIN_WIDTH = 320
const MAX_WIDTH = 2400
const ZOOM_STEPS = [25, 50, 75, 100, 125] as const
const MIN_ZOOM = ZOOM_STEPS[0]
const MAX_ZOOM = ZOOM_STEPS[4]

const focusRing = {
  '&:focus-visible': {
    outline: `${tokenSchema.size.alias.focusRing} solid ${tokenSchema.color.alias.focusRing}`,
    outlineOffset: -2,
  },
}

const presetClass = css({
  ...focusRing,
  display: 'flex',
  flex: '1 0 auto',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  height: 24,
  paddingInline: 8,
  border: 0,
  backgroundColor: tokenSchema.color.background.canvas,
  color: tokenSchema.color.foreground.neutralSecondary,
  fontFamily: 'inherit',
  fontSize: 12,
  lineHeight: 1.5,
  letterSpacing: '0.01em',
  whiteSpace: 'nowrap',
  cursor: 'pointer',
  '& small': { fontSize: 8 },
  '&:hover': { color: tokenSchema.color.foreground.neutral },
  '&[aria-pressed=true]': {
    backgroundColor: tokenSchema.color.background.surfaceTertiary,
    color: tokenSchema.color.foreground.neutral,
  },
  '&[aria-pressed=true] small': {
    color: tokenSchema.color.foreground.neutralSecondary,
  },
})

const freeClass = css({
  display: 'flex',
  flexShrink: 0,
  alignItems: 'center',
  gap: 5,
  boxSizing: 'border-box',
  width: 100,
  height: 24,
  paddingInline: 8,
  borderRadius: 5,
  backgroundColor: `color-mix(in srgb, ${tokenSchema.color.scale.slate10} 80%, ${tokenSchema.color.background.canvas})`,
  color: tokenSchema.color.background.surface,
  fontSize: 12,
  '& button': {
    ...focusRing,
    padding: 0,
    border: 0,
    background: 'none',
    color: 'inherit',
    font: 'inherit',
    fontWeight: 500,
    letterSpacing: '0.01em',
    cursor: 'pointer',
  },
  '& label': {
    display: 'flex',
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    alignSelf: 'stretch',
    paddingInline: 5,
    borderRadius: 5,
    backgroundColor: `color-mix(in srgb, ${tokenSchema.color.scale.slate10} 60%, ${tokenSchema.color.background.canvas})`,
    fontSize: 8,
    cursor: 'text',
  },
  '& input': {
    flex: 1,
    minWidth: 0,
    padding: 0,
    border: 0,
    outline: 'none',
    appearance: 'textfield',
    background: 'none',
    color: 'inherit',
    font: 'inherit',
    fontWeight: 600,
    fontVariantNumeric: 'tabular-nums',
  },
  '& input::-webkit-outer-spin-button, & input::-webkit-inner-spin-button': {
    appearance: 'none',
    margin: 0,
  },
  '& label:focus-within': {
    outline: `${tokenSchema.size.alias.focusRing} solid ${tokenSchema.color.alias.focusRing}`,
  },
  '& label span': { color: tokenSchema.color.scale.slate5 },
})

// `&&&&` outranks ActionButton's own prominence and state selectors.
const iconButtonClass = css({
  '&&&&': {
    boxSizing: 'border-box',
    width: 28,
    minWidth: 28,
    height: 27,
    padding: 6,
    border: 0,
    borderInlineStart: `1px solid ${tokenSchema.color.background.surface}`,
    borderRadius: 6,
    backgroundColor: tokenSchema.color.background.canvas,
    color: tokenSchema.color.foreground.neutral,
    cursor: 'pointer',
    '&[data-interaction=hover], &[data-interaction=press]': {
      backgroundColor: tokenSchema.color.background.canvas,
      color: tokenSchema.color.foreground.neutralEmphasis,
    },
    '&[data-selected]': {
      backgroundColor: tokenSchema.color.background.surfaceTertiary,
      color: tokenSchema.color.foreground.neutralEmphasis,
    },
    '&:disabled': { cursor: 'default', opacity: 0.4 },
  },
})

const zoomLabelClass = css({
  '&&&&': {
    minWidth: 35,
    height: 27,
    paddingInline: 0,
    border: 0,
    backgroundColor: 'transparent',
    color: tokenSchema.color.foreground.neutral,
    fontSize: 12,
    letterSpacing: '0.01em',
    fontVariantNumeric: 'tabular-nums',
    cursor: 'pointer',
    [actionButtonClassList.selector('text', 'descendant')]: { marginInline: 0 },
    '&[data-interaction=hover], &[data-interaction=press]': {
      backgroundColor: 'transparent',
      color: tokenSchema.color.foreground.neutralEmphasis,
    },
  },
})

const ANNOTATION_TOOLS = [
  { id: 'select', label: '選取元素', key: 'V', icon: mousePointer2Icon },
  { id: 'region', label: '框選區域', key: 'R', icon: boxSelectIcon },
  { id: 'draw', label: '手繪', key: 'D', icon: pencilIcon },
  { id: 'erase', label: '擦除標記', key: 'E', icon: eraserIcon },
] as const

function ToolbarButton({
  label,
  tooltip = label,
  icon,
  isSelected,
  isDisabled,
  onPress,
}: {
  label: string
  tooltip?: string
  icon: ComponentProps<typeof Icon>['src']
  isSelected?: boolean
  isDisabled?: boolean
  onPress: () => void
}) {
  return (
    <TooltipTrigger delay={400}>
      {isSelected === undefined ? (
        <ActionButton
          aria-label={label}
          isDisabled={isDisabled}
          onPress={onPress}
          UNSAFE_className={iconButtonClass}
        >
          <Icon src={icon} size="small" />
        </ActionButton>
      ) : (
        <ToggleButton
          aria-label={label}
          isSelected={isSelected}
          isDisabled={isDisabled}
          onPress={onPress}
          UNSAFE_className={iconButtonClass}
        >
          <Icon src={icon} size="small" />
        </ToggleButton>
      )}
      <Tooltip>{tooltip}</Tooltip>
    </TooltipTrigger>
  )
}

function AnnotationButtons({
  annotation,
}: {
  annotation: AnnotationController
}) {
  const isAnnotating = annotation.mode === 'annotating'
  return (
    <div
      role="toolbar"
      aria-label="標註工具"
      style={{ display: 'flex', alignItems: 'center', gap: 3 }}
    >
      {ANNOTATION_TOOLS.map((tool) => {
        const active = isAnnotating && annotation.tool === tool.id
        return (
          <ToolbarButton
            key={tool.id}
            label={tool.label}
            tooltip={
              active
                ? `${tool.label}（Esc 離開）`
                : `${tool.label} (${tool.key})`
            }
            icon={tool.icon}
            isSelected={active}
            isDisabled={
              (tool.id === 'select' && !annotation.canSelectElements) ||
              (tool.id === 'erase' && !annotation.hasDraftMarks)
            }
            onPress={() => {
              if (active) annotation.cancelAnnotating()
              else if (isAnnotating) annotation.setTool(tool.id)
              else annotation.startAnnotating(tool.id)
            }}
          />
        )
      })}
      <ToolbarButton
        label="復原"
        tooltip="復原（Cmd/Ctrl+Z）"
        icon={undo2Icon}
        isDisabled={!annotation.hasDraftMarks}
        onPress={annotation.undoDraft}
      />
      <ToolbarButton
        label={annotation.showAnnotations ? '隱藏標註' : '顯示標註'}
        icon={annotation.showAnnotations ? eyeIcon : eyeOffIcon}
        isDisabled={annotation.threads.length === 0}
        onPress={() => {
          const next = !annotation.showAnnotations
          annotation.setShowAnnotations(next)
          if (!next) annotation.setActiveThreadId(null)
        }}
      />
    </div>
  )
}

export type ZoomMode = 'fit' | number

export function PreviewToolbar({
  viewportWidth,
  width,
  zoomMode,
  zoomPercent,
  annotation,
  onViewportWidthChange,
  onZoomModeChange,
  onReload,
  canReload,
  showUrlInput,
  onToggleUrlInput,
}: {
  viewportWidth: number | undefined
  width: number
  zoomMode: ZoomMode
  zoomPercent: number
  annotation?: AnnotationController
  onViewportWidthChange: (width: number | undefined) => void
  onZoomModeChange: (mode: ZoomMode) => void
  onReload?: () => void
  canReload?: boolean
  showUrlInput?: boolean
  onToggleUrlInput?: () => void
}) {
  const [widthDraft, setWidthDraft] = useState<string | null>(null)
  const commitWidthDraft = (raw: string) => {
    setWidthDraft(null)
    const parsed = Number.parseInt(raw, 10)
    if (!Number.isFinite(parsed)) return
    onViewportWidthChange(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, parsed)))
  }

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 10,
        minWidth: 0,
      }}
    >
      <fieldset
        aria-label="預覽寬度"
        style={{
          display: 'flex',
          flex: '1 1 480px',
          gap: 2,
          minWidth: 0,
          margin: 0,
          padding: 0,
          border: 0,
          borderRadius: 6,
          overflow: 'hidden',
        }}
      >
        {WIDTH_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className={presetClass}
            aria-pressed={viewportWidth === preset.width}
            onClick={() => {
              setWidthDraft(null)
              onViewportWidthChange(preset.width)
            }}
          >
            <span>{preset.label}</span>
            <small>{preset.width}px</small>
          </button>
        ))}
        <div className={freeClass}>
          <button
            type="button"
            title="符合預覽框寬度"
            onClick={() => {
              setWidthDraft(null)
              onViewportWidthChange(undefined)
            }}
          >
            自訂
          </button>
          <label>
            <input
              type="number"
              aria-label="預覽寬度（px）"
              min={MIN_WIDTH}
              max={MAX_WIDTH}
              value={widthDraft ?? (width > 0 ? String(width) : '')}
              onChange={(event) => setWidthDraft(event.currentTarget.value)}
              onBlur={(event) => commitWidthDraft(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  commitWidthDraft(event.currentTarget.value)
                  event.currentTarget.blur()
                } else if (event.key === 'Escape') {
                  setWidthDraft(null)
                  event.currentTarget.blur()
                }
              }}
            />
            <span>px</span>
          </label>
        </div>
      </fieldset>

      <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
        <ToolbarButton
          label="縮小"
          icon={minusIcon}
          isDisabled={zoomPercent <= MIN_ZOOM}
          onPress={() =>
            onZoomModeChange(
              ZOOM_STEPS.findLast((step) => step < zoomPercent) ?? MIN_ZOOM,
            )
          }
        />
        <TooltipTrigger delay={400}>
          <ActionButton
            aria-label={`縮放 ${zoomPercent}%`}
            onPress={() => onZoomModeChange(zoomMode === 'fit' ? 100 : 'fit')}
            UNSAFE_className={zoomLabelClass}
          >
            {zoomPercent}%
          </ActionButton>
          <Tooltip>{zoomMode === 'fit' ? '縮放至 100%' : '符合預覽框'}</Tooltip>
        </TooltipTrigger>
        <ToolbarButton
          label="放大"
          icon={plusIcon}
          isDisabled={zoomPercent >= MAX_ZOOM}
          onPress={() =>
            onZoomModeChange(
              ZOOM_STEPS.find((step) => step > zoomPercent) ?? MAX_ZOOM,
            )
          }
        />
      </div>

      {annotation && <AnnotationButtons annotation={annotation} />}

      <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
        {onToggleUrlInput && (
          <ToolbarButton
            label={showUrlInput ? '隱藏預覽網址' : '編輯預覽網址'}
            icon={link2Icon}
            isSelected={Boolean(showUrlInput)}
            onPress={onToggleUrlInput}
          />
        )}
        {onReload && (
          <ToolbarButton
            label="重新載入預覽"
            icon={rotateCcwIcon}
            isDisabled={!canReload}
            onPress={onReload}
          />
        )}
      </div>
    </div>
  )
}
