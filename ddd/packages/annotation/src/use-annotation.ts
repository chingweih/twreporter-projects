import { useHotkeys } from '@tanstack/react-hotkeys'
import { getStroke } from 'perfect-freehand'
import { type PointerEvent, useMemo, useState } from 'react'
import { useIframeBridge } from './iframe-bridge'
import type {
  AnnotationElement,
  AnnotationMarks,
  AnnotationPoint,
  AnnotationRect,
} from './schema'

// Screen pixels.
const MIN_REGION_SIZE = 6
const MIN_POINT_DISTANCE = 2

export const ANNOTATION_TOOLS = [
  { id: 'select', hotkey: 'V' },
  { id: 'region', hotkey: 'R' },
  { id: 'draw', hotkey: 'D' },
  { id: 'erase', hotkey: 'E' },
] as const
export type AnnotationTool = (typeof ANNOTATION_TOOLS)[number]['id']
export type AnnotationController = ReturnType<typeof useAnnotation>

// Undo needs insertion order. The saved format groups marks by tool.
type Mark = AnnotationMarks[keyof AnnotationMarks][number]

function groupMarks(items: readonly Mark[]) {
  const marks: AnnotationMarks = { elements: [], regions: [], strokes: [] }
  for (const item of items) {
    if ('selector' in item) marks.elements.push(item)
    else if ('points' in item) marks.strokes.push(item)
    else marks.regions.push(item)
  }
  return marks
}

type Gesture = {
  pointerId: number
  id: string
  start: AnnotationPoint
} & (
  | { kind: 'region'; end: AnnotationPoint }
  | { kind: 'draw'; points: AnnotationPoint[] }
)

function drawnMark(
  gesture: Gesture,
): AnnotationMarks['regions' | 'strokes'][number] {
  const { id, start } = gesture
  if (gesture.kind === 'draw') return { id, points: gesture.points, width: 4 }
  const { end } = gesture
  return {
    id,
    rect: {
      x: Math.min(start.x, end.x),
      y: Math.min(start.y, end.y),
      width: Math.abs(end.x - start.x),
      height: Math.abs(end.y - start.y),
    },
  }
}

/**
 * Connects to the guest script in the iframe and owns the unsent draft.
 * Marks are in page pixels. `toCanvas` converts them to pixels on screen.
 */
export function useAnnotation({
  iframe,
  selectors,
  viewportWidth,
  scale,
  onSubmit,
  onDismiss,
}: {
  iframe: HTMLIFrameElement | null
  selectors: readonly string[]
  viewportWidth: number
  scale: number
  /** Resolves to whether the draft was saved. A failed draft stays open. */
  onSubmit: (marks: AnnotationMarks, body: string) => Promise<boolean>
  onDismiss?: () => void
}) {
  const [draft, setDraft] = useState<{
    viewportWidth: number
    tool: AnnotationTool | null
    items: readonly Mark[]
    isSubmitting: boolean
  }>({ viewportWidth, tool: null, items: [], isSubmitting: false })
  const { items, isSubmitting } = draft
  const [target, setTarget] = useState<Omit<AnnotationElement, 'id'> | null>(
    null,
  )
  const [gesture, setGesture] = useState<Gesture | null>(null)

  // Elements follow reflow. A drawing stays at its original page width.
  const widthChanged = draft.viewportWidth !== viewportWidth
  const restoreWidth =
    widthChanged && items.some((item) => !('selector' in item))
      ? draft.viewportWidth
      : null
  const tool = restoreWidth === null ? draft.tool : null
  if (widthChanged && restoreWidth === null)
    setDraft({ ...draft, viewportWidth })
  if (widthChanged && (target || gesture)) {
    setTarget(null)
    setGesture(null)
  }

  const marks = useMemo(
    () => groupMarks(restoreWidth === null ? items : []),
    [items, restoreWidth],
  )
  const { guest, documentVersion, layout } = useIframeBridge(
    iframe,
    selectors,
    marks.elements,
  )

  const selectTool = (next: AnnotationTool | null) => {
    if (isSubmitting) return
    setDraft({ ...draft, tool: next, items: next ? items : [] })
    setTarget(null)
    setGesture(null)
  }
  const undo = () => {
    if (!isSubmitting) setDraft({ ...draft, items: items.slice(0, -1) })
  }

  useHotkeys([
    ...ANNOTATION_TOOLS.map(({ id, hotkey }) => ({
      hotkey,
      callback: () => selectTool(id),
      options: {
        enabled:
          tool !== null &&
          !isSubmitting &&
          (id !== 'erase' || items.length > 0),
      },
    })),
    {
      hotkey: 'Mod+Z',
      callback: (event) => {
        const field = event.target
        if (
          field instanceof HTMLInputElement ||
          (field instanceof HTMLElement && field.isContentEditable) ||
          (field instanceof HTMLTextAreaElement && field.value)
        )
          return
        event.preventDefault()
        undo()
      },
      options: {
        enabled: tool !== null && items.length > 0 && !isSubmitting,
        preventDefault: false,
      },
    },
    {
      hotkey: 'Escape',
      callback: () => (draft.tool ? selectTool(null) : onDismiss?.()),
      options: {
        enabled:
          !isSubmitting && (draft.tool !== null || onDismiss !== undefined),
        ignoreInputs: true,
      },
    },
  ])

  const rectOf = (item: AnnotationMarks['elements' | 'regions'][number]) =>
    'selector' in item ? (layout.rects[item.selector] ?? item.rect) : item.rect
  const boxesOf = ({ elements, regions }: AnnotationMarks) => [
    ...elements.map((item) => ({ id: item.id, rect: rectOf(item) })),
    ...regions,
  ]
  const boundsOf = (marks: AnnotationMarks) => {
    let x = Infinity
    let y = Infinity
    let right = -Infinity
    let bottom = -Infinity
    for (const { rect } of boxesOf(marks)) {
      x = Math.min(x, rect.x)
      y = Math.min(y, rect.y)
      right = Math.max(right, rect.x + rect.width)
      bottom = Math.max(bottom, rect.y + rect.height)
    }
    for (const { points, width } of marks.strokes) {
      const padding = width + 4
      for (const point of points) {
        x = Math.min(x, point.x - padding)
        y = Math.min(y, point.y - padding)
        right = Math.max(right, point.x + padding)
        bottom = Math.max(bottom, point.y + padding)
      }
    }
    return x === Infinity
      ? null
      : { x, y, width: right - x, height: bottom - y }
  }

  const hitTest = async (canvasX: number, canvasY: number) =>
    guest?.hitTest(canvasX / scale, canvasY / scale).catch(() => null) ?? null
  const toPagePoint = ({ nativeEvent }: PointerEvent) => ({
    x: nativeEvent.offsetX / scale + layout.scrollX,
    y: nativeEvent.offsetY / scale + layout.scrollY,
  })
  const extendGesture = (current: Gesture, point: AnnotationPoint): Gesture => {
    if (current.kind === 'region') return { ...current, end: point }
    const last = current.points.at(-1) ?? current.start
    const distance = Math.hypot(point.x - last.x, point.y - last.y)
    return distance * scale < MIN_POINT_DISTANCE
      ? current
      : { ...current, points: [...current.points, point] }
  }

  const erase = (point: AnnotationPoint) => {
    const context =
      marks.strokes.length && document.createElement('canvas').getContext('2d')
    const index = items.findLastIndex((item) => {
      if ('points' in item) {
        if (!context) return false
        const path = new Path2D()
        for (const { x, y } of item.points) path.lineTo(x, y)
        context.lineCap = 'round'
        context.lineJoin = 'round'
        context.lineWidth = item.width + 10 / scale
        return context.isPointInStroke(path, point.x, point.y)
      }
      const bounds = rectOf(item)
      return (
        point.x >= bounds.x &&
        point.x <= bounds.x + bounds.width &&
        point.y >= bounds.y &&
        point.y <= bounds.y + bounds.height
      )
    })
    if (index >= 0) setDraft({ ...draft, items: items.toSpliced(index, 1) })
  }

  return {
    isConnected: guest !== null && documentVersion > 0,
    documentVersion,
    isSubmitting,
    restoreWidth,
    tool,
    target:
      tool === 'select' &&
      !marks.elements.some(({ selector }) => selector === target?.selector)
        ? target
        : null,
    draft: marks,
    draftBounds: boundsOf(marks),
    live: gesture ? groupMarks([...items, drawnMark(gesture)]) : marks,
    boxesOf,
    boundsOf,
    toCanvas: (rect: AnnotationRect) => ({
      x: (rect.x - layout.scrollX) * scale,
      y: (rect.y - layout.scrollY) * scale,
      width: rect.width * scale,
      height: rect.height * scale,
    }),
    strokeOutline: ({ points, width }: AnnotationMarks['strokes'][number]) =>
      getStroke(
        points.map(({ x, y }) => [
          (x - layout.scrollX) * scale,
          (y - layout.scrollY) * scale,
        ]),
        { size: Math.max(3, width * 1.4 * scale), thinning: 0.35 },
      ).join(' '),
    selectTool,
    undo,
    reveal: (saved: AnnotationMarks) => {
      const bounds = boundsOf(saved)
      if (bounds)
        guest?.reveal(bounds, saved.elements[0]?.selector).catch(() => {})
      return bounds
    },
    submit: async (body: string) => {
      if (isSubmitting || !items.length || restoreWidth !== null) return false
      setDraft({ ...draft, isSubmitting: true })
      setGesture(null)
      setTarget(null)
      let saved = false
      try {
        saved = await onSubmit(marks, body)
        return saved
      } finally {
        setDraft((current) => ({
          ...current,
          tool: saved ? null : current.tool,
          items: saved ? [] : current.items,
          isSubmitting: false,
        }))
      }
    },
    inputProps: {
      onPointerDown: async (event: PointerEvent) => {
        if (isSubmitting || !event.isPrimary || event.button !== 0) return
        const point = toPagePoint(event)
        if (tool === 'region' || tool === 'draw') {
          const { pointerId } = event
          event.currentTarget.setPointerCapture(pointerId)
          const start = { id: crypto.randomUUID(), pointerId, start: point }
          setGesture(
            tool === 'region'
              ? { ...start, kind: tool, end: point }
              : { ...start, kind: tool, points: [point] },
          )
          return
        }
        if (tool === 'erase') return erase(point)
        const {
          shiftKey,
          nativeEvent: { offsetX, offsetY },
        } = event
        const picked = await hitTest(offsetX, offsetY)
        if (!picked) return
        const element = { ...picked, id: crypto.randomUUID() }
        setDraft((current) => {
          // The click can finish after Escape, a resize, or a submit.
          if (
            current.tool !== 'select' ||
            current.viewportWidth !== viewportWidth ||
            current.isSubmitting
          )
            return current
          const index = current.items.findIndex(
            (item) => 'selector' in item && item.selector === picked.selector,
          )
          if (index >= 0)
            return { ...current, items: current.items.toSpliced(index, 1) }
          const kept = shiftKey
            ? current.items
            : current.items.filter((item) => !('selector' in item))
          return { ...current, items: [...kept, element] }
        })
      },
      onPointerMove: async (event: PointerEvent) => {
        if (isSubmitting || !event.isPrimary) return
        if (tool === 'select') {
          const { offsetX, offsetY } = event.nativeEvent
          setTarget(await hitTest(offsetX, offsetY))
        } else if (gesture?.pointerId === event.pointerId) {
          const point = toPagePoint(event)
          setGesture((current) => current && extendGesture(current, point))
        }
      },
      onPointerUp: (event: PointerEvent) => {
        if (gesture?.pointerId !== event.pointerId) return
        const mark = drawnMark(extendGesture(gesture, toPagePoint(event)))
        const isLargeEnough =
          'rect' in mark
            ? Math.min(mark.rect.width, mark.rect.height) * scale >=
              MIN_REGION_SIZE
            : mark.points.length > 1
        if (isLargeEnough) setDraft({ ...draft, items: [...items, mark] })
        setGesture(null)
      },
      onPointerCancel: () => setGesture(null),
      onPointerLeave: async () => {
        if (tool === 'select') setTarget(await hitTest(-1, -1))
      },
    },
  }
}
