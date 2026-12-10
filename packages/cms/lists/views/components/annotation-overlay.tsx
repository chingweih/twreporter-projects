import type { AnnotationController } from '@data-reporter/annotation'
import type { AnnotationRect } from '@data-reporter/annotation/schema'
import { Icon } from '@keystar/ui/icon'
import { checkIcon } from '@keystar/ui/icon/icons/checkIcon'
import { css, tokenSchema } from '@keystar/ui/style'
import type { ComponentProps, Ref } from 'react'
import { twreporterColor } from '../../../constants/colors'
import {
  type GraphAnnotationThread,
  isReflowed,
  type useGraphAnnotationUI,
} from '../use-graph-annotations'
import { offscreenArrow, pinPosition } from './pin-position'

const ACCENT = twreporterColor.supportiveMain
const RESOLVED = tokenSchema.color.foreground.neutralSecondary

const overlayClass = css({
  position: 'absolute',
  inset: 0,
  isolation: 'isolate',
  pointerEvents: 'none',
  '& > div, & svg': { position: 'absolute', inset: 0 },
  '& svg': { width: '100%', height: '100%' },
})

const threadsClass = css({
  transition: 'opacity 140ms ease',
  '&[data-dimmed=true]': { opacity: 0.3 },
  '&[data-dimmed=false] button': { pointerEvents: 'auto' },
})

const boxClass = css({
  position: 'absolute',
  boxSizing: 'border-box',
  padding: 0,
  border: `2px solid ${ACCENT}`,
  borderRadius: 3,
  backgroundColor: `color-mix(in srgb, ${ACCENT} 16%, transparent)`,
  cursor: 'pointer',
})

const targetLabelClass = css({
  position: 'absolute',
  maxWidth: 240,
  padding: '2px 7px',
  overflow: 'hidden',
  borderRadius: 5,
  backgroundColor: ACCENT,
  color: twreporterColor.neutralGray900,
  fontSize: 11,
  fontWeight: 600,
  lineHeight: '16px',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
})

const pinClass = css({
  position: 'absolute',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 2,
  minWidth: 22,
  height: 22,
  padding: '0 5px',
  transform: 'translate(-50%, -50%)',
  border: `2px solid ${twreporterColor.neutralWhite}`,
  borderRadius: 11,
  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.2)',
  font: 'inherit',
  fontSize: 11,
  fontWeight: 600,
  lineHeight: 1,
  cursor: 'pointer',
})

const toStyle = ({ x, y, width, height }: AnnotationRect) => ({
  left: x,
  top: y,
  width,
  height,
})

function Thread({
  thread,
  index,
  annotation,
  ui,
}: {
  thread: GraphAnnotationThread
  index: number
  annotation: AnnotationController
  ui: ReturnType<typeof useGraphAnnotationUI>
}) {
  const { id, viewportWidth, resolvedAt } = thread
  const isOtherWidth = isReflowed(thread, ui.width)
  const marks = isOtherWidth
    ? { ...thread.marks, regions: [], strokes: [] }
    : thread.marks
  const [element] = marks.elements
  const bounds = annotation.boundsOf(
    element ? { elements: [element], regions: [], strokes: [] } : marks,
  )
  if (!bounds) return null

  const isActive = id === ui.activeThreadId || id === ui.hoveredThreadId
  const color = resolvedAt ? RESOLVED : ACCENT
  const fade = (percent: number) =>
    `color-mix(in srgb, ${color} ${percent}%, transparent)`
  const buttonProps = {
    type: 'button',
    onClick: () => {
      if (isOtherWidth) ui.setViewportWidth(viewportWidth)
      ui.update({
        activeThreadId: id === ui.activeThreadId && !isOtherWidth ? null : id,
      })
    },
    onMouseEnter: () => ui.update({ hoveredThreadId: id }),
    onMouseLeave: () => ui.update({ hoveredThreadId: null }),
  } satisfies ComponentProps<'button'>

  const pinRect = annotation.toCanvas(bounds)
  const arrow = offscreenArrow(pinRect, ui.canvas)
  const label = `開啟留言 ${index + 1}${isOtherWidth ? `（${viewportWidth}px）` : ''}`
  return (
    <>
      <svg aria-hidden="true" fill={isActive ? color : fade(80)}>
        {marks.strokes.map((stroke) => (
          <polygon key={stroke.id} points={annotation.strokeOutline(stroke)} />
        ))}
      </svg>
      {annotation.boxesOf(marks).map((box) => {
        const rect = annotation.toCanvas(box.rect)
        if (offscreenArrow(rect, ui.canvas)) return null
        return (
          <button
            key={box.id}
            {...buttonProps}
            tabIndex={-1}
            aria-label={`選取留言 ${index + 1}`}
            className={boxClass}
            style={{
              ...toStyle(rect),
              borderColor: isActive ? color : fade(80),
              backgroundColor: fade(isActive ? 16 : 10),
            }}
          />
        )
      })}
      <button
        {...buttonProps}
        aria-label={label}
        title={label}
        className={pinClass}
        style={{
          ...pinPosition(
            pinRect,
            ui.canvas,
            Boolean(element?.label.startsWith('li')),
          ),
          zIndex: isActive ? 2 : 1,
          borderStyle: arrow || isOtherWidth ? 'dashed' : 'solid',
          backgroundColor: color,
          color:
            twreporterColor[resolvedAt ? 'neutralWhite' : 'neutralGray900'],
          outline: isActive ? `3px solid ${fade(28)}` : undefined,
        }}
      >
        {arrow === '←' && arrow}
        {resolvedAt ? <Icon src={checkIcon} size="small" /> : index + 1}
        {arrow !== '←' && arrow}
      </button>
    </>
  )
}

/** Draws pins and marks over the iframe in canvas pixels. */
export function AnnotationOverlay({
  annotation,
  ui,
  threads,
  draftAnchorRef,
}: {
  annotation: AnnotationController
  ui: ReturnType<typeof useGraphAnnotationUI>
  threads: readonly GraphAnnotationThread[]
  draftAnchorRef: Ref<HTMLDivElement>
}) {
  const { tool, target, live, draftBounds, toCanvas } = annotation
  const targetRect = target && toCanvas(target.rect)
  return (
    <div className={overlayClass}>
      <div className={threadsClass} data-dimmed={tool !== null}>
        {threads.map((thread, index) => (
          <Thread
            key={thread.id}
            thread={thread}
            index={index}
            annotation={annotation}
            ui={ui}
          />
        ))}
      </div>

      {annotation.boxesOf(live).map(({ id, rect }) => (
        <div key={id} className={boxClass} style={toStyle(toCanvas(rect))} />
      ))}
      <svg aria-hidden="true" fill={ACCENT}>
        {live.strokes.map((stroke) => (
          <polygon key={stroke.id} points={annotation.strokeOutline(stroke)} />
        ))}
      </svg>
      {draftBounds && (
        <div ref={draftAnchorRef} style={toStyle(toCanvas(draftBounds))} />
      )}

      {target && targetRect && (
        <>
          <div className={boxClass} style={toStyle(targetRect)} />
          <div
            className={targetLabelClass}
            style={{
              left: Math.max(4, Math.min(targetRect.x, ui.canvas.width - 180)),
              top: targetRect.y >= 26 ? targetRect.y - 24 : targetRect.y + 4,
            }}
          >
            {target.label}
          </div>
        </>
      )}

      {tool && (
        <div
          {...annotation.inputProps}
          style={{
            pointerEvents: 'auto',
            cursor: tool === 'erase' ? 'pointer' : 'crosshair',
            touchAction: 'none',
          }}
        />
      )}
    </div>
  )
}
