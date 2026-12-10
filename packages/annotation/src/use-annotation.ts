import { useHotkeys } from '@tanstack/react-hotkeys'
import { connect, type RemoteProxy, WindowMessenger } from 'penpal'
import { getStroke } from 'perfect-freehand'
import { type PointerEvent, useEffect, useState } from 'react'
import type { GuestLayout, GuestMethods, HostMethods } from './iframe-bridge'
import type {
  AnnotationElement,
  AnnotationMarks,
  AnnotationPoint,
  AnnotationRect,
} from './schema'

const EMPTY_MARKS: AnnotationMarks = { elements: [], regions: [], strokes: [] }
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

const mergeMarks = (items: readonly AnnotationMarks[]): AnnotationMarks => ({
  elements: items.flatMap(({ elements }) => elements),
  regions: items.flatMap(({ regions }) => regions),
  strokes: items.flatMap(({ strokes }) => strokes),
})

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
  /** Elements of the saved threads, which the guest keeps reporting rects for. */
  selectors: readonly string[]
  viewportWidth: number
  scale: number
  /** Resolves to whether the draft was saved. A failed draft stays open. */
  onSubmit: (marks: AnnotationMarks, body: string) => Promise<boolean>
  /** Escape while no tool is active. */
  onDismiss?: () => void
}) {
  const [guest, setGuest] = useState<RemoteProxy<GuestMethods> | null>(null)
  const [documentVersion, setDocumentVersion] = useState(0)
  const [layout, setLayout] = useState<GuestLayout>({
    scrollX: 0,
    scrollY: 0,
    rects: {},
  })
  const [tool, setTool] = useState<AnnotationTool | null>(null)
  const [target, setTarget] = useState<Omit<AnnotationElement, 'id'> | null>(
    null,
  )
  const [gesture, setGesture] = useState<{
    id: string
    points: AnnotationPoint[]
  } | null>(null)
  // One item per mark, oldest first.
  const [draft, setDraft] = useState<readonly AnnotationMarks[]>([])
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Draft marks only line up at the width they were drawn at.
  const [draftWidth, setDraftWidth] = useState(viewportWidth)
  if (draftWidth !== viewportWidth) {
    setDraftWidth(viewportWidth)
    setDraft([])
  }

  useEffect(() => {
    if (!iframe?.contentWindow) return
    const connection = connect<GuestMethods>({
      // Proxied previews have an opaque origin. The messenger still only talks
      // to this iframe's window.
      messenger: new WindowMessenger({
        remoteWindow: iframe.contentWindow,
        allowedOrigins: ['*'],
      }),
      methods: {
        attach: () => setDocumentVersion((version) => version + 1),
        updateLayout: setLayout,
      } satisfies HostMethods,
    })
    connection.promise.then(setGuest, () => {})
    return () => {
      connection.destroy()
      setGuest(null)
    }
  }, [iframe])

  const marks = mergeMarks(draft)
  const trackedKey = [
    ...selectors,
    ...marks.elements.map(({ selector }) => selector),
  ].join('\0')
  useEffect(() => {
    // Async, because penpal throws when Fast Refresh has closed the connection.
    const track = async () => {
      if (documentVersion > 0) {
        await guest?.track(trackedKey.split('\0').filter(Boolean))
      }
    }
    track().catch(() => {})
  }, [guest, documentVersion, trackedKey])

  const selectTool = (next: AnnotationTool | null) => {
    if (isSubmitting) return
    setTool(next)
    setTarget(null)
    setGesture(null)
    if (!next) setDraft([])
  }
  const undo = () => {
    if (!isSubmitting) setDraft(draft.slice(0, -1))
  }

  useHotkeys([
    ...ANNOTATION_TOOLS.map(({ id, hotkey }) => ({
      hotkey,
      callback: () => selectTool(id),
      options: { enabled: tool !== null },
    })),
    {
      hotkey: 'Mod+Z',
      callback: (event) => {
        // A field with text keeps its own undo.
        const field = event.target
        if (
          (field instanceof HTMLInputElement ||
            field instanceof HTMLTextAreaElement) &&
          field.value
        )
          return
        event.preventDefault()
        undo()
      },
      options: { enabled: tool !== null, preventDefault: false },
    },
    {
      hotkey: 'Escape',
      callback: () => (tool ? selectTool(null) : onDismiss?.()),
      options: {
        enabled: tool !== null || onDismiss !== undefined,
        ignoreInputs: tool === null,
      },
    },
  ])

  /** The live page rects of the elements and regions. */
  const boxesOf = ({ elements, regions }: AnnotationMarks) => [
    ...elements.map(({ id, selector, rect }) => ({
      id,
      rect: layout.rects[selector] ?? rect,
    })),
    ...regions,
  ]
  /** The page rect around every mark. */
  const boundsOf = (marks: AnnotationMarks) => {
    const rects = [
      ...boxesOf(marks).map(({ rect }) => rect),
      ...marks.strokes.flatMap(({ points, width }) =>
        points.map(({ x, y }) => ({
          x: x - width - 4,
          y: y - width - 4,
          width: width * 2 + 8,
          height: width * 2 + 8,
        })),
      ),
    ]
    if (rects.length === 0) return null
    const x = Math.min(...rects.map((rect) => rect.x))
    const y = Math.min(...rects.map((rect) => rect.y))
    return {
      x,
      y,
      width: Math.max(...rects.map((rect) => rect.x + rect.width)) - x,
      height: Math.max(...rects.map((rect) => rect.y + rect.height)) - y,
    }
  }

  const getLiveMark = (): AnnotationMarks | null => {
    const start = gesture?.points[0]
    const end = gesture?.points.at(-1)
    if (!gesture || !start || !end) return null
    if (tool === 'draw')
      return { ...EMPTY_MARKS, strokes: [{ ...gesture, width: 4 }] }
    const rect = {
      x: Math.min(start.x, end.x),
      y: Math.min(start.y, end.y),
      width: Math.abs(end.x - start.x),
      height: Math.abs(end.y - start.y),
    }
    return { ...EMPTY_MARKS, regions: [{ id: gesture.id, rect }] }
  }
  const liveMark = getLiveMark()

  const hitTest = async (canvasX: number, canvasY: number) =>
    guest?.hitTest(canvasX / scale, canvasY / scale).catch(() => null) ?? null
  const toPagePoint = ({ nativeEvent }: PointerEvent) => ({
    x: nativeEvent.offsetX / scale + layout.scrollX,
    y: nativeEvent.offsetY / scale + layout.scrollY,
  })

  return {
    isConnected: guest !== null && documentVersion > 0,
    /** Changes when the iframe loads a new document. */
    documentVersion,
    isSubmitting,
    tool,
    /** The element under the pointer that a click would add. */
    target:
      tool === 'select' &&
      !marks.elements.some(({ selector }) => selector === target?.selector)
        ? target
        : null,
    draft: marks,
    draftBounds: boundsOf(marks),
    /** The draft plus the mark that is being drawn. */
    live: liveMark ? mergeMarks([...draft, liveMark]) : marks,
    boxesOf,
    boundsOf,
    toCanvas: (rect: AnnotationRect) => ({
      x: (rect.x - layout.scrollX) * scale,
      y: (rect.y - layout.scrollY) * scale,
      width: rect.width * scale,
      height: rect.height * scale,
    }),
    /** The outline of a stroke in canvas pixels, for an SVG polygon. */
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
      if (!bounds) return
      guest?.reveal(bounds, saved.elements[0]?.selector).catch(() => {})
    },
    submit: async (body: string) => {
      setIsSubmitting(true)
      const isSaved = await onSubmit(marks, body)
      setIsSubmitting(false)
      if (isSaved) selectTool(null)
      return isSaved
    },
    /** For a layer that covers the iframe while a tool is active. */
    inputProps: {
      onPointerDown: async (event: PointerEvent) => {
        if (isSubmitting || event.button !== 0) return
        const point = toPagePoint(event)
        if (tool === 'region' || tool === 'draw') {
          event.currentTarget.setPointerCapture(event.pointerId)
          setGesture({ id: crypto.randomUUID(), points: [point] })
          return
        }
        if (tool === 'erase') {
          const hit = draft.findLast((item) => {
            const bounds = boundsOf(item)
            return (
              bounds &&
              point.x >= bounds.x &&
              point.x <= bounds.x + bounds.width &&
              point.y >= bounds.y &&
              point.y <= bounds.y + bounds.height
            )
          })
          setDraft(draft.filter((item) => item !== hit))
          return
        }
        const isAdditive = event.shiftKey
        const { offsetX, offsetY } = event.nativeEvent
        const picked = await hitTest(offsetX, offsetY)
        if (!picked) return
        setDraft((current) => {
          const others = current.filter(
            ({ elements: [element] }) => element?.selector !== picked.selector,
          )
          // A second click on an element removes it.
          if (others.length < current.length) return others
          const kept = isAdditive
            ? current
            : current.filter(({ elements }) => elements.length === 0)
          const element = { ...picked, id: crypto.randomUUID() }
          return [...kept, { ...EMPTY_MARKS, elements: [element] }]
        })
      },
      onPointerMove: async (event: PointerEvent) => {
        const { offsetX, offsetY } = event.nativeEvent
        const point = toPagePoint(event)
        setGesture((current) => {
          const [start] = current?.points ?? []
          const last = current?.points.at(-1)
          if (!current || !start || !last) return current
          if (tool === 'region') return { ...current, points: [start, point] }
          const distance = Math.hypot(point.x - last.x, point.y - last.y)
          return distance * scale < MIN_POINT_DISTANCE
            ? current
            : { ...current, points: [...current.points, point] }
        })
        if (tool === 'select') setTarget(await hitTest(offsetX, offsetY))
      },
      onPointerUp: () => {
        const rect = liveMark?.regions[0]?.rect
        const isLargeEnough = rect
          ? Math.min(rect.width, rect.height) * scale >= MIN_REGION_SIZE
          : gesture && gesture.points.length > 1
        if (liveMark && isLargeEnough) setDraft([...draft, liveMark])
        setGesture(null)
      },
      onPointerCancel: () => setGesture(null),
      // A point outside the page has no element. Asking the guest keeps this
      // behind the replies to earlier moves.
      onPointerLeave: async () => setTarget(await hitTest(-1, -1)),
    },
  }
}
