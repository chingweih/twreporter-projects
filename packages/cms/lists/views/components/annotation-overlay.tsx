import {
  type AnnotationController,
  type AnnotationRect,
  type AnnotationThread,
  isReflowedAtWidth,
  useAnnotationFloating,
} from '@data-reporter/annotation'
import { Icon } from '@keystar/ui/icon'
import { checkIcon } from '@keystar/ui/icon/icons/checkIcon'
import { tokenSchema } from '@keystar/ui/style'
import {
  type CSSProperties,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from 'react'
import TextareaAutosize, {
  type TextareaAutosizeProps,
} from 'react-textarea-autosize'
import { twreporterColor } from '../../../constants/colors'

const ACCENT = twreporterColor.supportiveMain
const ACCENT_FILL = `color-mix(in srgb, ${ACCENT} 16%, transparent)`
const ACCENT_FILL_IDLE = `color-mix(in srgb, ${ACCENT} 10%, transparent)`
const ACCENT_BORDER_IDLE = `color-mix(in srgb, ${ACCENT} 80%, transparent)`
const RESOLVED_STROKE = tokenSchema.color.foreground.neutralSecondary
const RESOLVED_FILL = `color-mix(in srgb, ${RESOLVED_STROKE} 10%, transparent)`
const SURFACE = tokenSchema.color.background.surface
const BORDER = tokenSchema.color.alias.borderIdle
const TEXT = tokenSchema.color.foreground.neutral
const ON_ACCENT = twreporterColor.neutralGray900
const PIN_RADIUS = 11
const PIN_GAP = 4

export const annotationTextareaStyle = {
  display: 'block',
  boxSizing: 'border-box',
  width: '100%',
  minWidth: 0,
  resize: 'none',
  border: 0,
  borderBottom: `1px solid ${BORDER}`,
  backgroundColor: 'transparent',
  color: TEXT,
  fontFamily: 'inherit',
  fontSize: 13,
  lineHeight: '20px',
  padding: '5px 0',
  outline: 'none',
} satisfies TextareaAutosizeProps['style']

export function isPlainEnterSubmit(
  event: KeyboardEvent<HTMLTextAreaElement>,
): boolean {
  return (
    event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing
  )
}

function markBoxStyle(rect: AnnotationRect, zIndex: number): CSSProperties {
  return {
    position: 'absolute',
    left: rect.x,
    top: rect.y,
    width: rect.width,
    height: rect.height,
    border: `2px solid ${ACCENT}`,
    backgroundColor: ACCENT_FILL,
    borderRadius: 3,
    boxSizing: 'border-box',
    pointerEvents: 'none',
    zIndex,
  }
}

type OffscreenSide = 'left' | 'right' | 'top' | 'bottom'

const OFFSCREEN_ARROW: Record<OffscreenSide, string> = {
  left: '←',
  right: '→',
  top: '↑',
  bottom: '↓',
}

function detectOffscreenSide(
  bounds: AnnotationRect,
  canvasWidth: number,
  canvasHeight: number,
): OffscreenSide | null {
  const cx = bounds.x + bounds.width / 2
  const cy = bounds.y + bounds.height / 2
  if (bounds.x + bounds.width <= 0 || cx < 0) return 'left'
  if (bounds.x >= canvasWidth || cx > canvasWidth) return 'right'
  if (bounds.y + bounds.height <= 0 || cy < 0) return 'top'
  if (bounds.y >= canvasHeight || cy > canvasHeight) return 'bottom'
  return null
}

// Off-screen pins stick to the edge they point toward.
function resolveOffscreenPin(
  side: OffscreenSide,
  bounds: AnnotationRect,
  canvasWidth: number,
  canvasHeight: number,
) {
  const padX = side === 'left' || side === 'right' ? 24 : 13
  const padY = 13
  const right = Math.max(padX, canvasWidth - padX)
  const bottom = Math.max(padY, canvasHeight - padY)
  const x = Math.min(Math.max(padX, bounds.x + bounds.width / 2), right)
  const y = Math.min(
    Math.max(
      padY,
      Math.min(bounds.y + PIN_RADIUS, bounds.y + bounds.height / 2),
    ),
    bottom,
  )
  return {
    left: side === 'left' ? padX : side === 'right' ? right : x,
    top: side === 'top' ? padY : side === 'bottom' ? bottom : y,
  }
}

// Places the pin beside the marks without covering them: inside tall bars and
// full-width regions, beside other marks when there is room.
function resolvePinPosition(
  bounds: AnnotationRect,
  canvasWidth: number,
  canvasHeight: number,
  preferLeft: boolean,
) {
  const r = PIN_RADIUS
  const span = r * 2 + PIN_GAP
  const lineY = Math.min(bounds.y + r, bounds.y + bounds.height / 2)
  const isTallBar =
    bounds.height >= 72 && bounds.width >= 14 && bounds.width < 160
  const isWideCell = bounds.width >= 96 && bounds.height <= 48
  const isFullWidthRegion =
    bounds.height >= 64 && bounds.width > canvasWidth - span * 2

  let x = bounds.x + bounds.width - r
  let y = bounds.y + bounds.height + r + PIN_GAP
  if (isTallBar) {
    x = bounds.x + bounds.width / 2
    y = bounds.y + r + 4
  } else if (isFullWidthRegion) {
    x = bounds.x + bounds.width - r - 4
    y = bounds.y + r + 4
  } else if (preferLeft && bounds.x >= span) {
    x = bounds.x - r - PIN_GAP
    y = bounds.y + bounds.height / 2
  } else if (bounds.x + bounds.width + span <= canvasWidth) {
    x = bounds.x + bounds.width + r + PIN_GAP
    y = lineY
  } else if (isWideCell) {
    x = bounds.x + r + 6
    y = bounds.y + bounds.height / 2
  } else if (bounds.x >= span) {
    x = bounds.x - r - PIN_GAP
    y = lineY
  }

  const pad = r + 2
  return {
    left: Math.min(Math.max(pad, x), Math.max(pad, canvasWidth - pad)),
    top: Math.min(Math.max(pad, y), Math.max(pad, canvasHeight - pad)),
  }
}

function pinStyle({
  hasArrow,
  muted,
  isResolved,
  isActive,
  interactive,
}: {
  hasArrow: boolean
  muted: boolean
  isResolved: boolean
  isActive: boolean
  interactive: boolean
}): CSSProperties {
  return {
    position: 'absolute',
    transform: 'translate(-50%, -50%)',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    boxSizing: 'border-box',
    minWidth: 20,
    height: hasArrow ? 18 : 20,
    paddingInline: hasArrow ? 4 : 5,
    borderRadius: 999,
    border: `2px ${muted ? 'dashed' : 'solid'} ${twreporterColor.neutralWhite}`,
    backgroundColor: isResolved ? RESOLVED_STROKE : ACCENT,
    color: isResolved ? twreporterColor.neutralWhite : ON_ACCENT,
    opacity: muted && !isActive ? 0.85 : 1,
    fontSize: hasArrow ? 10 : 11,
    fontWeight: 600,
    lineHeight: 1,
    fontVariantNumeric: 'tabular-nums',
    boxShadow: isActive
      ? `0 0 0 3px color-mix(in srgb, ${ACCENT} 28%, transparent), 0 2px 6px rgba(0,0,0,0.22)`
      : '0 2px 6px rgba(0, 0, 0, 0.2)',
    cursor: 'pointer',
    pointerEvents: interactive ? 'auto' : 'none',
    zIndex: isActive ? 4 : 2,
  }
}

function ThreadPin({
  bounds,
  canvasWidth,
  canvasHeight,
  preferLeft,
  index,
  viewportWidth,
  isResolved,
  isActive,
  isReflowed,
  interactive,
  onHover,
  onActivate,
}: {
  bounds: AnnotationRect
  canvasWidth: number
  canvasHeight: number
  preferLeft: boolean
  index: number
  viewportWidth: number
  isResolved: boolean
  isActive: boolean
  isReflowed: boolean
  interactive: boolean
  onHover: (hovered: boolean) => void
  onActivate: () => void
}) {
  const offscreen = detectOffscreenSide(bounds, canvasWidth, canvasHeight)
  const position = offscreen
    ? resolveOffscreenPin(offscreen, bounds, canvasWidth, canvasHeight)
    : resolvePinPosition(bounds, canvasWidth, canvasHeight, preferLeft)
  const label = isReflowed
    ? `開啟留言 ${index + 1}（${viewportWidth}px）`
    : `開啟留言 ${index + 1}`

  return (
    <button
      type="button"
      title={offscreen ? `${label} (off-screen)` : label}
      aria-label={label}
      style={{
        ...pinStyle({
          hasArrow: offscreen !== null,
          muted: isReflowed || offscreen !== null,
          isResolved,
          isActive,
          interactive,
        }),
        left: position.left,
        top: position.top,
      }}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      onClick={(event) => {
        event.stopPropagation()
        onActivate()
      }}
    >
      {isResolved ? <Icon src={checkIcon} size="small" /> : index + 1}
      {offscreen && (
        <span style={{ order: offscreen === 'left' ? -1 : 1 }}>
          {OFFSCREEN_ARROW[offscreen]}
        </span>
      )}
    </button>
  )
}

function SavedThreadLayer({
  thread,
  index,
  controller,
  canvasWidth,
  canvasHeight,
  currentViewportWidth,
  onJumpViewportWidth,
}: {
  thread: AnnotationThread
  index: number
  controller: AnnotationController
  canvasWidth: number
  canvasHeight: number
  currentViewportWidth: number
  onJumpViewportWidth: (width: number) => void
}) {
  const isReflowed = isReflowedAtWidth(thread, currentViewportWidth)
  const firstElement = thread.marks.elements[0]
  if (isReflowed && !firstElement) return null

  const interactive = controller.mode === 'idle'
  const isResolved = Boolean(thread.resolvedAt)
  const isActive =
    thread.id === controller.activeThreadId ||
    thread.id === controller.hoveredThreadId
  const stroke = isResolved
    ? RESOLVED_STROKE
    : isActive
      ? ACCENT
      : ACCENT_BORDER_IDLE
  const fill = isResolved
    ? RESOLVED_FILL
    : isActive
      ? ACCENT_FILL
      : ACCENT_FILL_IDLE
  const pinBounds = controller.resolveMarksBounds(
    firstElement
      ? { elements: [firstElement], regions: [], strokes: [] }
      : thread.marks,
  )
  const boxes = [
    ...thread.marks.elements.map((mark) => ({
      id: mark.id,
      rect: controller.resolveElementRect(mark),
    })),
    ...(isReflowed
      ? []
      : thread.marks.regions.map((region) => ({
          id: region.id,
          rect: controller.resolveRegionRect(region.rect),
        }))),
  ].filter(
    (box) => detectOffscreenSide(box.rect, canvasWidth, canvasHeight) === null,
  )

  const setHovered = (hovered: boolean) => {
    if (interactive) controller.setHoveredThreadId(hovered ? thread.id : null)
  }
  const activate = () => {
    if (isReflowed) {
      onJumpViewportWidth(thread.viewportWidth)
      controller.setActiveThreadId(thread.id)
      return
    }
    controller.setActiveThreadId(
      controller.activeThreadId === thread.id ? null : thread.id,
    )
  }

  return (
    <>
      {!isReflowed && thread.marks.strokes.length > 0 && (
        <svg
          aria-hidden="true"
          width={canvasWidth}
          height={canvasHeight}
          style={{
            position: 'absolute',
            inset: 0,
            overflow: 'visible',
            pointerEvents: 'none',
          }}
        >
          {thread.marks.strokes.map((mark) => (
            <path
              key={mark.id}
              d={controller.getStrokePath(mark.points, mark.width)}
              fill={stroke}
            />
          ))}
        </svg>
      )}

      {boxes.map((box) => (
        <button
          key={box.id}
          type="button"
          tabIndex={-1}
          aria-label={`選取留言 ${index + 1}`}
          style={{
            position: 'absolute',
            left: box.rect.x,
            top: box.rect.y,
            width: box.rect.width,
            height: box.rect.height,
            padding: 0,
            border: `${isActive ? 2 : 1.5}px solid ${stroke}`,
            backgroundColor: fill,
            borderRadius: 3,
            boxSizing: 'border-box',
            pointerEvents: interactive ? 'auto' : 'none',
            cursor: 'pointer',
            zIndex: isActive ? 3 : 1,
          }}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onClick={(event) => {
            event.stopPropagation()
            activate()
          }}
        />
      ))}

      {pinBounds && (
        <ThreadPin
          bounds={pinBounds}
          canvasWidth={canvasWidth}
          canvasHeight={canvasHeight}
          preferLeft={Boolean(firstElement?.label.startsWith('li'))}
          index={index}
          viewportWidth={thread.viewportWidth}
          isResolved={isResolved}
          isActive={isActive}
          isReflowed={isReflowed}
          interactive={interactive}
          onHover={setHovered}
          onActivate={activate}
        />
      )}
    </>
  )
}

function DraftMarksLayer({
  controller,
  canvasWidth,
  canvasHeight,
}: {
  controller: AnnotationController
  canvasWidth: number
  canvasHeight: number
}) {
  const { draft, liveRect, liveStroke, hoveredElement } = controller
  return (
    <>
      <svg
        aria-hidden="true"
        width={canvasWidth}
        height={canvasHeight}
        style={{
          position: 'absolute',
          inset: 0,
          overflow: 'visible',
          pointerEvents: 'none',
          zIndex: 8,
        }}
      >
        {draft.strokes.map((stroke) => (
          <path
            key={stroke.id}
            d={controller.getStrokePath(stroke.points, stroke.width)}
            fill={ACCENT}
          />
        ))}
        {liveStroke && (
          <path d={controller.getStrokePath(liveStroke)} fill={ACCENT} />
        )}
      </svg>

      {draft.elements.map((mark) => (
        <div
          key={mark.id}
          style={markBoxStyle(controller.resolveElementRect(mark), 8)}
        />
      ))}
      {draft.regions.map((region) => (
        <div
          key={region.id}
          style={markBoxStyle(controller.resolveRegionRect(region.rect), 8)}
        />
      ))}
      {liveRect && <div style={markBoxStyle(liveRect, 9)} />}

      {hoveredElement && (
        <>
          <div style={markBoxStyle(hoveredElement.rect, 9)} />
          <div
            style={{
              position: 'absolute',
              left: Math.min(
                Math.max(4, hoveredElement.rect.x),
                Math.max(4, canvasWidth - 180),
              ),
              top:
                hoveredElement.rect.y >= 26
                  ? hoveredElement.rect.y - 24
                  : hoveredElement.rect.y + 4,
              maxWidth: 240,
              padding: '2px 7px',
              borderRadius: 5,
              backgroundColor: ACCENT,
              color: ON_ACCENT,
              fontSize: 11,
              fontWeight: 600,
              lineHeight: '16px',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.18)',
              pointerEvents: 'none',
              zIndex: 11,
            }}
          >
            {hoveredElement.label}
          </div>
        </>
      )}
    </>
  )
}

export function AnnotationOverlay({
  controller,
  canvasWidth,
  canvasHeight,
  currentViewportWidth,
  isReady,
  onJumpViewportWidth,
  onCanvasElement,
}: {
  controller: AnnotationController
  canvasWidth: number
  canvasHeight: number
  currentViewportWidth: number
  isReady: boolean
  onJumpViewportWidth: (width: number) => void
  onCanvasElement: (element: HTMLDivElement | null) => void
}) {
  const isAnnotating = controller.mode === 'annotating'
  return (
    <div
      ref={onCanvasElement}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 5,
      }}
    >
      {controller.showAnnotations &&
        isReady &&
        controller.documentVersion > 0 && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              opacity: isAnnotating ? 0.3 : 1,
              transition: 'opacity 140ms ease',
              pointerEvents: 'none',
            }}
          >
            {controller.threads.map((thread, index) => (
              <SavedThreadLayer
                key={thread.id}
                thread={thread}
                index={index}
                controller={controller}
                canvasWidth={canvasWidth}
                canvasHeight={canvasHeight}
                currentViewportWidth={currentViewportWidth}
                onJumpViewportWidth={onJumpViewportWidth}
              />
            ))}
          </div>
        )}

      {isAnnotating && (
        <>
          <DraftMarksLayer
            controller={controller}
            canvasWidth={canvasWidth}
            canvasHeight={canvasHeight}
          />
          <div
            {...controller.inputLayerProps}
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'auto',
              cursor: controller.tool === 'erase' ? 'pointer' : 'crosshair',
              touchAction: 'none',
              zIndex: 10,
            }}
          />
        </>
      )}
    </div>
  )
}

export function DraftComposer({
  controller,
  anchorRect,
  canvasElement,
  boundaryElement,
}: {
  controller: AnnotationController
  anchorRect: AnnotationRect
  canvasElement: HTMLDivElement | null
  boundaryElement: HTMLDivElement | null
}) {
  const [commentText, setCommentText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const canSubmit = !submitting && commentText.trim().length > 0
  const { setFloatingElement, floatingStyles } = useAnnotationFloating({
    anchorRect,
    canvasElement,
    boundaryElement,
    placement: 'bottom-start',
  })

  useEffect(() => {
    composerRef.current?.focus({ preventScroll: true })
  }, [])

  const submit = async () => {
    const trimmed = commentText.trim()
    if (!trimmed || submitting) return
    setSubmitting(true)
    setErrorMessage(null)
    try {
      await controller.submitDraft(trimmed)
      setCommentText('')
    } catch {
      setErrorMessage('無法送出留言，請再試一次。')
    } finally {
      setSubmitting(false)
    }
  }

  const firstElement = controller.draft.elements[0]
  return (
    <div
      ref={setFloatingElement}
      style={{
        ...floatingStyles,
        pointerEvents: 'auto',
        zIndex: 25,
        width: 'min(340px, calc(100% - 16px))',
        borderRadius: 12,
        border: `1px solid ${BORDER}`,
        backgroundColor: `color-mix(in srgb, ${SURFACE} 97%, transparent)`,
        backdropFilter: 'blur(12px)',
        boxShadow: '0 14px 36px rgba(0, 0, 0, 0.48)',
        overflow: 'hidden',
      }}
    >
      {firstElement && (
        <div
          style={{
            padding: '6px 10px 0',
            fontSize: 11,
            fontWeight: 500,
            color: tokenSchema.color.foreground.neutralSecondary,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {firstElement.label}
        </div>
      )}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 8,
          padding: 8,
        }}
      >
        <TextareaAutosize
          ref={composerRef}
          minRows={1}
          maxRows={4}
          dir="auto"
          aria-label="標註留言"
          placeholder="說明想修改的地方…"
          disabled={submitting}
          value={commentText}
          style={{ ...annotationTextareaStyle, flex: 1 }}
          onChange={(event) => {
            setCommentText(event.currentTarget.value)
            setErrorMessage(null)
          }}
          onKeyDown={(event) => {
            // Keeps the window shortcuts (tools, undo, Esc) out of the textarea.
            event.stopPropagation()
            if (event.key === 'Escape') {
              event.preventDefault()
              controller.cancelAnnotating()
            } else if (
              (event.metaKey || event.ctrlKey) &&
              event.key.toLowerCase() === 'z' &&
              commentText.length === 0
            ) {
              event.preventDefault()
              controller.undoDraft()
            } else if (isPlainEnterSubmit(event)) {
              event.preventDefault()
              void submit()
            }
          }}
        />
        <button
          type="button"
          disabled={!canSubmit}
          title="送出（Enter）"
          onClick={() => void submit()}
          style={{
            height: 32,
            paddingInline: 12,
            flexShrink: 0,
            border: 0,
            borderRadius: 7,
            backgroundColor: ACCENT,
            color: ON_ACCENT,
            fontSize: 12,
            fontWeight: 600,
            cursor: canSubmit ? 'pointer' : 'default',
            opacity: canSubmit ? 1 : 0.45,
          }}
        >
          {submitting ? '送出中…' : '留言'}
        </button>
      </div>
      {errorMessage && (
        <div
          role="alert"
          style={{
            padding: '0 8px 8px',
            fontSize: 11,
            color: tokenSchema.color.foreground.critical,
          }}
        >
          {errorMessage}
        </div>
      )}
    </div>
  )
}
