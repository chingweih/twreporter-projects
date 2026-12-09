import { connect, type RemoteProxy, WindowMessenger } from 'penpal'
import {
  type PointerEvent,
  type PointerEventHandler,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react'
import {
  type PageView,
  pointInsideRect,
  rectFromPoints,
  rectsOverlapClosely,
  scaleRect,
  strokeCanvasBounds,
  strokeCanvasPath,
  toCanvasRect,
  unionRects,
} from './geometry'
import {
  ANNOTATION_BRIDGE_CHANNEL,
  type BridgeMetrics,
  type GuestMethods,
  type HostMethods,
} from './iframe-bridge'
import type {
  AnnotationElementMark,
  AnnotationMarks,
  AnnotationPoint,
  AnnotationRect,
  AnnotationRegion,
  AnnotationStroke,
  AnnotationThread,
  AnnotationTool,
} from './schema'

const MIN_REGION_PX = 6
const STROKE_BASE_WIDTH = 4
const EMPTY_LAYOUT = {
  scrollX: 0,
  scrollY: 0,
  revision: 0,
}
const TOOL_KEYS: Partial<Record<string, AnnotationTool>> = {
  v: 'select',
  r: 'region',
  d: 'draw',
  e: 'erase',
}

type DraftMark =
  | { readonly kind: 'element'; readonly mark: AnnotationElementMark }
  | { readonly kind: 'region'; readonly mark: AnnotationRegion }
  | { readonly kind: 'stroke'; readonly mark: AnnotationStroke }

type Gesture =
  | {
      readonly kind: 'region'
      readonly start: AnnotationPoint
      readonly current: AnnotationPoint
    }
  | { readonly kind: 'draw'; readonly points: readonly AnnotationPoint[] }

export interface UseAnnotationOptions {
  readonly target: HTMLIFrameElement | null
  /** Threads to draw; the caller decides which ones are visible. */
  readonly threads: readonly AnnotationThread[]
  readonly viewportWidth: number
  readonly scale: number
  readonly enabled: boolean
  readonly activeThreadId: string | null
  readonly onActiveThreadChange: (id: string | null) => void
  readonly hoveredThreadId: string | null
  readonly onHoveredThreadChange: (id: string | null) => void
  readonly onCreateAnnotation: (input: {
    marks: AnnotationMarks
    viewportWidth: number
    body: string
  }) => Promise<string | null>
}

export type AnnotationController = ReturnType<typeof useAnnotation>

export function useAnnotation({
  target,
  threads,
  viewportWidth,
  scale,
  enabled,
  activeThreadId,
  onActiveThreadChange,
  hoveredThreadId,
  onHoveredThreadChange,
  onCreateAnnotation,
}: UseAnnotationOptions) {
  const [mode, setMode] = useState<'idle' | 'annotating'>('idle')
  const [tool, setToolState] = useState<AnnotationTool>('region')
  const [showAnnotations, setShowAnnotations] = useState(true)
  // The draft stays locked while it is sent, so the reset after the send drops nothing.
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [draft, setDraft] = useState<readonly DraftMark[]>([])
  // Draft marks are page pixels at one layout, so a new width starts a new draft.
  const [draftViewportWidth, setDraftViewportWidth] = useState(viewportWidth)
  if (draftViewportWidth !== viewportWidth) {
    setDraftViewportWidth(viewportWidth)
    setDraft([])
  }
  const [liveGesture, setLiveGesture] = useState<Gesture | null>(null)
  const [rawHoveredElement, setHoveredElement] = useState<{
    label: string
    rect: AnnotationRect
  } | null>(null)
  const [guest, setGuest] = useState<RemoteProxy<GuestMethods> | null>(null)
  const [trackedRects, setTrackedRects] = useState<
    Readonly<Record<string, AnnotationRect | null>>
  >({})
  const [layout, setLayout] = useState(EMPTY_LAYOUT)
  const [documentVersion, setDocumentVersion] = useState(0)
  const gestureRef = useRef<Gesture | null>(null)
  const hoverRequestIdRef = useRef(0)
  const interactionListenersRef = useRef(new Set<() => void>())

  // Marks are page pixels, so annotating needs the guest's scroll offsets.
  const isConnected = enabled && guest !== null && documentVersion > 0
  const activeThread =
    threads.find((thread) => thread.id === activeThreadId) ?? null
  const draftMarks: AnnotationMarks = {
    elements: draft.flatMap((item) =>
      item.kind === 'element' ? [item.mark] : [],
    ),
    regions: draft.flatMap((item) =>
      item.kind === 'region' ? [item.mark] : [],
    ),
    strokes: draft.flatMap((item) =>
      item.kind === 'stroke' ? [item.mark] : [],
    ),
  }
  const view: PageView = {
    scale,
    scrollX: layout.scrollX,
    scrollY: layout.scrollY,
  }

  const updateGesture = (next: Gesture | null) => {
    gestureRef.current = next
    setLiveGesture(next)
  }

  const notifyUserInteraction = useEffectEvent(() => {
    for (const listener of interactionListenersRef.current) listener()
  })

  const handleAttach = useEffectEvent(() => {
    setDocumentVersion((version) => version + 1)
  })

  const handleLayout = useEffectEvent(
    (metrics: BridgeMetrics, rects: Record<string, AnnotationRect | null>) => {
      setTrackedRects(rects)
      setLayout((current) => ({ ...metrics, revision: current.revision + 1 }))
    },
  )

  useEffect(() => {
    const remoteWindow = target?.contentWindow
    if (!enabled || !remoteWindow) return
    const connection = connect<GuestMethods>({
      // Proxied previews have an opaque origin; the messenger still only
      // talks to this iframe's window.
      messenger: new WindowMessenger({ remoteWindow, allowedOrigins: ['*'] }),
      channel: ANNOTATION_BRIDGE_CHANNEL,
      methods: {
        attach: () => handleAttach(),
        layout: (metrics, rects) => handleLayout(metrics, rects),
        userInput: () => notifyUserInteraction(),
      } satisfies HostMethods,
    })
    connection.promise.then(setGuest, () => {})
    return () => {
      connection.destroy()
      setGuest(null)
      setTrackedRects({})
      setLayout(EMPTY_LAYOUT)
    }
  }, [enabled, target])

  const trackedSelectorsKey = Array.from(
    new Set(
      [
        ...threads.flatMap((thread) => thread.marks.elements),
        ...draftMarks.elements,
      ].map((mark) => mark.selector),
    ),
  ).join('\0')
  useEffect(() => {
    if (!guest || documentVersion === 0) return
    guest
      .track(trackedSelectorsKey ? trackedSelectorsKey.split('\0') : [])
      .catch(() => {})
  }, [guest, documentVersion, trackedSelectorsKey])

  const resetDraft = () => {
    updateGesture(null)
    setDraft([])
    setHoveredElement(null)
  }

  const cancelAnnotating = () => {
    if (isSubmitting) return
    resetDraft()
    setMode('idle')
  }

  const startAnnotating = (nextTool: AnnotationTool) => {
    if (isSubmitting) return
    resetDraft()
    onActiveThreadChange(null)
    setShowAnnotations(true)
    setToolState(nextTool)
    setMode('annotating')
  }

  const setTool = (next: AnnotationTool) => {
    if (isSubmitting) return
    updateGesture(null)
    setToolState(next)
    setHoveredElement(null)
  }

  const undoDraft = () => {
    if (!isSubmitting) setDraft((current) => current.slice(0, -1))
  }

  const handleEscape = useEffectEvent((event: KeyboardEvent) => {
    if (event.isComposing || (mode === 'idle' && !activeThreadId)) return
    event.preventDefault()
    if (mode === 'annotating') cancelAnnotating()
    else onActiveThreadChange(null)
  })

  const handleShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (
      mode !== 'annotating' ||
      (event.target instanceof HTMLElement &&
        (event.target.matches('input, textarea, select') ||
          event.target.isContentEditable))
    )
      return
    const key = event.key.toLowerCase()
    if (event.metaKey || event.ctrlKey) {
      if (key !== 'z') return
      event.preventDefault()
      undoDraft()
      return
    }
    const nextTool = event.altKey ? undefined : TOOL_KEYS[key]
    if (nextTool) setTool(nextTool)
  })

  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (event: KeyboardEvent) =>
      event.key === 'Escape' ? handleEscape(event) : handleShortcut(event)
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled])

  const resolveElementRect = (mark: AnnotationElementMark): AnnotationRect => {
    const live = trackedRects[mark.selector]
    return live ? scaleRect(live, scale) : toCanvasRect(mark.rect, view)
  }

  const resolveRegionRect = (rect: AnnotationRect) => toCanvasRect(rect, view)

  const resolveMarksBounds = (marks: AnnotationMarks) =>
    unionRects([
      ...marks.elements.map(resolveElementRect),
      ...marks.regions.map((region) => toCanvasRect(region.rect, view)),
      ...marks.strokes.map((stroke) => strokeCanvasBounds(stroke, view)),
    ])

  const readPointer = (event: PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    return {
      x,
      y,
      page: { x: x / scale + layout.scrollX, y: y / scale + layout.scrollY },
    }
  }
  const hitTest = (pointer: ReturnType<typeof readPointer>) =>
    guest
      ? guest.hitTest(pointer.x / scale, pointer.y / scale).catch(() => null)
      : Promise.resolve(null)

  const handlePointerDown: PointerEventHandler<HTMLElement> = (event) => {
    if (mode !== 'annotating' || isSubmitting || event.button !== 0) return
    const pointer = readPointer(event)
    event.preventDefault()
    event.stopPropagation()
    if (tool === 'select') {
      const additive = event.shiftKey
      void hitTest(pointer).then((picked) => {
        if (!picked) return
        const mark = {
          id: crypto.randomUUID(),
          selector: picked.selector,
          label: picked.label,
          rect: {
            ...picked.rect,
            x: picked.rect.x + layout.scrollX,
            y: picked.rect.y + layout.scrollY,
          },
        }
        setDraft((current) => {
          const existing = current.find(
            (item) =>
              item.kind === 'element' && item.mark.selector === mark.selector,
          )
          if (existing) return current.filter((item) => item !== existing)
          const kept = additive
            ? current
            : current.filter((item) => item.kind !== 'element')
          return [...kept, { kind: 'element', mark }]
        })
      })
      return
    }
    if (tool === 'erase') {
      setDraft((current) => {
        const hit = current.findLast((item) =>
          pointInsideRect(
            pointer,
            item.kind === 'element'
              ? resolveElementRect(item.mark)
              : item.kind === 'region'
                ? toCanvasRect(item.mark.rect, view)
                : strokeCanvasBounds(item.mark, view),
          ),
        )
        return hit ? current.filter((item) => item !== hit) : current
      })
      return
    }
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Synthetic pointer events have no active pointer to capture.
    }
    updateGesture(
      tool === 'region'
        ? {
            kind: 'region',
            start: pointer.page,
            current: pointer.page,
          }
        : { kind: 'draw', points: [pointer.page] },
    )
  }

  const handlePointerMove: PointerEventHandler<HTMLElement> = (event) => {
    if (mode !== 'annotating') return
    const pointer = readPointer(event)
    const gesture = gestureRef.current
    if (!gesture) {
      if (tool === 'select') {
        const requestId = ++hoverRequestIdRef.current
        void hitTest(pointer).then((picked) => {
          if (requestId !== hoverRequestIdRef.current) return
          setHoveredElement(
            picked
              ? { label: picked.label, rect: scaleRect(picked.rect, scale) }
              : null,
          )
        })
      }
      return
    }
    event.preventDefault()
    if (gesture.kind === 'region') {
      updateGesture({ ...gesture, current: pointer.page })
      return
    }
    const last = gesture.points.at(-1)
    if (
      last &&
      Math.hypot(
        (pointer.page.x - last.x) * scale,
        (pointer.page.y - last.y) * scale,
      ) < 2
    ) {
      return
    }
    updateGesture({
      kind: 'draw',
      points: [...gesture.points, pointer.page],
    })
  }

  const handlePointerEnd: PointerEventHandler<HTMLElement> = (event) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    const gesture = gestureRef.current
    if (!gesture) return
    updateGesture(null)
    const id = crypto.randomUUID()
    if (gesture.kind === 'draw') {
      if (gesture.points.length < 2) return
      const points = [...gesture.points]
      setDraft((current) => [
        ...current,
        { kind: 'stroke', mark: { id, width: STROKE_BASE_WIDTH, points } },
      ])
      return
    }
    const rect = rectFromPoints(gesture.start, gesture.current)
    if (
      rect.width * scale < MIN_REGION_PX ||
      rect.height * scale < MIN_REGION_PX
    ) {
      return
    }
    setDraft((current) => [...current, { kind: 'region', mark: { id, rect } }])
  }

  const scrollToMarks = (marks: AnnotationMarks) => {
    const bounds = resolveMarksBounds(marks)
    guest
      ?.scrollTo({
        selector: marks.elements[0]?.selector,
        x: bounds
          ? (bounds.x + bounds.width / 2) / scale + layout.scrollX
          : undefined,
        y: bounds
          ? (bounds.y + bounds.height / 2) / scale + layout.scrollY
          : undefined,
      })
      .catch(() => {})
  }

  const submitDraft = async (body: string) => {
    setIsSubmitting(true)
    try {
      const createdId = await onCreateAnnotation({
        marks: draftMarks,
        viewportWidth: Math.max(1, Math.round(viewportWidth)),
        body,
      })
      resetDraft()
      setMode('idle')
      setShowAnnotations(true)
      if (createdId) onActiveThreadChange(createdId)
    } finally {
      setIsSubmitting(false)
    }
  }

  const subscribeUserInteraction = useCallback((listener: () => void) => {
    interactionListenersRef.current.add(listener)
    return () => {
      interactionListenersRef.current.delete(listener)
    }
  }, [])

  const hasDraftMarks = draft.length > 0
  const hoveredElement =
    tool === 'select' &&
    rawHoveredElement &&
    !draftMarks.elements.some((mark) =>
      rectsOverlapClosely(resolveElementRect(mark), rawHoveredElement.rect),
    )
      ? rawHoveredElement
      : null

  return {
    mode,
    tool,
    isConnected,
    showAnnotations,
    threads,
    activeThreadId,
    activeThread,
    hoveredThreadId,
    hoveredElement,
    draft: draftMarks,
    hasDraftMarks,
    isSubmitting,
    liveRect:
      liveGesture?.kind === 'region'
        ? toCanvasRect(
            rectFromPoints(liveGesture.start, liveGesture.current),
            view,
          )
        : null,
    liveStroke: liveGesture?.kind === 'draw' ? liveGesture.points : null,
    draftBounds:
      mode === 'annotating' && hasDraftMarks
        ? resolveMarksBounds(draftMarks)
        : null,
    documentVersion,
    layoutRevision: layout.revision,
    subscribeUserInteraction,
    setTool,
    setShowAnnotations,
    setActiveThreadId: onActiveThreadChange,
    setHoveredThreadId: onHoveredThreadChange,
    startAnnotating,
    cancelAnnotating,
    undoDraft,
    submitDraft,
    inputLayerProps: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerEnd,
      onPointerCancel: handlePointerEnd,
      onPointerLeave: () => {
        hoverRequestIdRef.current += 1
        setHoveredElement(null)
      },
    },
    resolveMarksBounds,
    resolveElementRect,
    resolveRegionRect,
    getStrokePath: (
      points: readonly AnnotationPoint[],
      strokeWidth = STROKE_BASE_WIDTH,
    ) => strokeCanvasPath(points, strokeWidth, view),
    scrollToMarks,
  }
}
