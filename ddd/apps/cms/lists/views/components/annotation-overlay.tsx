import type { AnnotationController } from '@data-reporter/annotation'
import type { AnnotationRect } from '@data-reporter/annotation/schema'
import { Icon } from '@keystar/ui/icon'
import { checkIcon } from '@keystar/ui/icon/icons/checkIcon'
import { css, tokenSchema } from '@keystar/ui/style'
import type { Ref } from 'react'
import {
  elementText,
  type GraphAnnotationThread,
  marksAtWidth,
  threadTitle,
  type useGraphAnnotationUI,
} from '../use-graph-annotations'
import { offscreenArrow, pinPosition } from './pin-position'

const ACCENT = tokenSchema.color.background.accentEmphasis
const RESOLVED = tokenSchema.color.foreground.neutralSecondary
const ON_ACCENT = tokenSchema.color.foreground.onEmphasis

const layer = { position: 'absolute', inset: 0 } as const

const overlayClass = css({
  ...layer,
  isolation: 'isolate',
  pointerEvents: 'none',
})

const threadsClass = css({
  ...layer,
  transition: 'opacity 140ms ease',
  '&[inert]': { opacity: 0.3 },
  '&:not([inert]) button': { pointerEvents: 'auto' },
})

const boxClass = css({
  boxSizing: 'border-box',
  padding: 0,
  border: `2px solid ${ACCENT}`,
  borderRadius: 3,
  backgroundColor: `color-mix(in srgb, ${ACCENT} 16%, transparent)`,
  cursor: 'pointer',
})

const targetLabelClass = css({
  position: 'absolute',
  boxSizing: 'border-box',
  maxWidth: 'min(240px, 100% - 8px)',
  padding: '3px 7px',
  overflow: 'hidden',
  borderRadius: 5,
  backgroundColor: ACCENT,
  color: ON_ACCENT,
  fontSize: 12,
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
  border: `2px solid ${ON_ACCENT}`,
  borderRadius: 11,
  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.2)',
  color: ON_ACCENT,
  font: 'inherit',
  fontSize: 11,
  fontWeight: 600,
  lineHeight: 1,
  cursor: 'pointer',
  '&:focus-visible': {
    outline: `2px solid ${tokenSchema.color.alias.focusRing}`,
    outlineOffset: 1,
  },
})

const toStyle = ({ x, y, width, height }: AnnotationRect) => ({
  position: 'absolute' as const,
  left: x,
  top: y,
  width,
  height,
})

function Strokes({
  strokes,
  fill,
  outline,
}: {
  strokes: GraphAnnotationThread['marks']['strokes']
  fill: string
  outline: AnnotationController['strokeOutline']
}) {
  if (!strokes.length) return null
  return (
    <svg
      aria-hidden="true"
      style={layer}
      width="100%"
      height="100%"
      fill={fill}
    >
      {strokes.map((stroke) => (
        <polygon key={stroke.id} points={outline(stroke)} />
      ))}
    </svg>
  )
}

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
  const { marks, isReflowed } = marksAtWidth(thread, ui.width)
  const [element] = marks.elements
  const boxes = annotation.boxesOf(marks)
  const bounds = element ? boxes[0]?.rect : annotation.boundsOf(marks)
  if (!bounds) return null

  const isExpanded = id === ui.activeThreadId
  const isActive = isExpanded || id === ui.hoveredThreadId
  const color = resolvedAt ? RESOLVED : ACCENT
  const fade = (percent: number) =>
    `color-mix(in srgb, ${color} ${percent}%, transparent)`
  const buttonProps = {
    ...ui.threadButtonProps(id, isReflowed ? viewportWidth : undefined),
    'aria-label': `留言 ${index + 1}，${threadTitle(thread)}`,
  }

  const pinRect = annotation.toCanvas(bounds)
  const { arrow, left, top } = pinPosition(
    pinRect,
    ui.canvas,
    Boolean(element && /^li(?:$|[. ])/.test(element.label)),
  )
  return (
    <>
      <Strokes
        strokes={marks.strokes}
        fill={isActive ? color : fade(80)}
        outline={annotation.strokeOutline}
      />
      {boxes.map((box) => {
        const rect = annotation.toCanvas(box.rect)
        if (offscreenArrow(rect, ui.canvas)) return null
        return (
          <button
            key={box.id}
            type="button"
            {...buttonProps}
            tabIndex={-1}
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
        type="button"
        {...buttonProps}
        title={thread.comments[0]?.body || threadTitle(thread)}
        className={pinClass}
        style={{
          left,
          top,
          zIndex: isActive ? 2 : 1,
          borderStyle: arrow || isReflowed ? 'dashed' : 'solid',
          backgroundColor: color,
          boxShadow: isActive ? `0 0 0 3px ${fade(28)}` : undefined,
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
      <div className={threadsClass} inert={tool !== null}>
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
      <Strokes
        strokes={live.strokes}
        fill={ACCENT}
        outline={annotation.strokeOutline}
      />
      {draftBounds && (
        <div ref={draftAnchorRef} style={toStyle(toCanvas(draftBounds))} />
      )}

      {target && targetRect && (
        <>
          <div className={boxClass} style={toStyle(targetRect)} />
          <div
            className={targetLabelClass}
            style={{
              left: Math.max(4, Math.min(targetRect.x, ui.canvas.width - 244)),
              top:
                targetRect.y >= 30
                  ? targetRect.y - 26
                  : Math.max(4, targetRect.y + 4),
            }}
          >
            {elementText(target.label) || '點選以標註'}
          </div>
        </>
      )}

      {tool && (
        <div
          {...annotation.inputProps}
          style={{
            ...layer,
            pointerEvents: 'auto',
            cursor: tool === 'erase' ? 'pointer' : 'crosshair',
            touchAction: 'none',
          }}
        />
      )}
    </div>
  )
}
