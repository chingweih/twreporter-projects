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
  type ContentMetrics,
  clamp01,
  normalizeRect,
  pointInsideRect,
  rectsOverlapClosely,
  scaleRect,
  strokeCanvasBounds,
  strokeCanvasPath,
  toCanvasRect,
  toNormalizedRect,
  unionRects,
} from './geometry'
import {
  ANNOTATION_BRIDGE_CHANNEL,
  type BridgeMetrics,
  type BridgeTarget,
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
  scrollWidth: 0,
  scrollHeight: 0,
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

interface HoveredElement {
  readonly label: string
  readonly rect: AnnotationRect
}

function toMarks(draft: readonly DraftMark[]): AnnotationMarks {
  return {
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
}

function toggleDraftElement(
  draft: readonly DraftMark[],
  mark: AnnotationElementMark,
  additive: boolean,
): readonly DraftMark[] {
  const existing = draft.find(
    (item) => item.kind === 'element' && item.mark.selector === mark.selector,
  )
  if (existing) return draft.filter((item) => item !== existing)
  const kept = additive
    ? draft
    : draft.filter((item) => item.kind !== 'element')
  return [...kept, { kind: 'element', mark }]
}

function toContentMetrics(
  metrics: BridgeMetrics,
  canvasWidth: number,
  canvasHeight: number,
  scale: number,
): ContentMetrics {
  return {
    width: Math.max(canvasWidth, metrics.scrollWidth * scale),
    height: Math.max(canvasHeight, metrics.scrollHeight * scale),
    scrollX: metrics.scrollX * scale,
    scrollY: metrics.scrollY * scale,
  }
}

function isEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.matches('input, textarea, select') || target.isContentEditable)
  )
}

export interface UseAnnotationOptions {
  readonly target: HTMLIFrameElement | null
  /** Threads to draw; the caller decides which ones are visible. */
  readonly threads: readonly AnnotationThread[]
  readonly viewportWidth: number
  readonly canvasWidth: number
  readonly canvasHeight: number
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
  canvasWidth,
  canvasHeight,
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
  const [draft, setDraft] = useState<readonly DraftMark[]>([])
  const [liveGesture, setLiveGesture] = useState<Gesture | null>(null)
  const [rawHoveredElement, setHoveredElement] =
    useState<HoveredElement | null>(null)
  const [guest, setGuest] = useState<RemoteProxy<GuestMethods> | null>(null)
  const [trackedRects, setTrackedRects] = useState<
    Readonly<Record<string, AnnotationRect | null>>
  >({})
  const [layout, setLayout] = useState(EMPTY_LAYOUT)
  const [documentVersion, setDocumentVersion] = useState(0)
  const gestureRef = useRef<Gesture | null>(null)
  const hoverRequestIdRef = useRef(0)
  const interactionListenersRef = useRef(new Set<() => void>())

  const canSelectElements = enabled && guest !== null && documentVersion > 0
  const activeThread =
    threads.find((thread) => thread.id === activeThreadId) ?? null
  const draftMarks = toMarks(draft)
  const content = toContentMetrics(layout, canvasWidth, canvasHeight, scale)

  const updateGesture = (next: Gesture | null) => {
    gestureRef.current = next
    setLiveGesture(next)
  }

  const notifyUserInteraction = useEffectEvent(() => {
    for (const listener of interactionListenersRef.current) listener()
  })

  const applyHover = (picked: BridgeTarget | null) => {
    if (mode !== 'annotating' || tool !== 'select') return
    setHoveredElement(
      picked
        ? { label: picked.label, rect: scaleRect(picked.rect, scale) }
        : null,
    )
  }

  const applyPick = (picked: BridgeTarget | null, additive: boolean) => {
    if (!picked || content.width <= 0 || content.height <= 0) return
    const mark = {
      id: crypto.randomUUID(),
      selector: picked.selector,
      label: picked.label,
      rect: toNormalizedRect(scaleRect(picked.rect, scale), content),
    }
    setDraft((current) => toggleDraftElement(current, mark, additive))
  }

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
    resetDraft()
    setMode('idle')
  }

  const startAnnotating = (nextTool: AnnotationTool) => {
    resetDraft()
    onActiveThreadChange(null)
    setShowAnnotations(true)
    setToolState(
      nextTool === 'select' && !canSelectElements ? 'region' : nextTool,
    )
    setMode('annotating')
  }

  const setTool = (next: AnnotationTool) => {
    if (next === 'select' && !canSelectElements) return
    updateGesture(null)
    setToolState(next)
    setHoveredElement(null)
  }

  const undoDraft = () => setDraft((current) => current.slice(0, -1))

  const handleEscape = useEffectEvent((event: KeyboardEvent) => {
    if (event.isComposing || (mode === 'idle' && !activeThreadId)) return
    event.preventDefault()
    if (mode === 'annotating') cancelAnnotating()
    else onActiveThreadChange(null)
  })

  const handleShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (mode !== 'annotating' || isEditableTarget(event.target)) return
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
    return live ? scaleRect(live, scale) : toCanvasRect(mark.rect, content)
  }

  const resolveRegionRect = (rect: AnnotationRect) =>
    toCanvasRect(rect, content)

  const resolveMarksBounds = (marks: AnnotationMarks) =>
    unionRects([
      ...marks.elements.map(resolveElementRect),
      ...marks.regions.map((region) => toCanvasRect(region.rect, content)),
      ...marks.strokes.map((stroke) => strokeCanvasBounds(stroke, content)),
    ])

  const readPointer = (event: PointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    return {
      x,
      y,
      normalized: {
        x: clamp01((x + content.scrollX) / content.width),
        y: clamp01((y + content.scrollY) / content.height),
      },
    }
  }
  type Pointer = ReturnType<typeof readPointer>

  const hitTest = (pointer: Pointer) =>
    guest
      ? guest.hitTest(pointer.x / scale, pointer.y / scale).catch(() => null)
      : Promise.resolve(null)

  const hoverAt = async (pointer: Pointer) => {
    const requestId = ++hoverRequestIdRef.current
    const picked = await hitTest(pointer)
    if (requestId === hoverRequestIdRef.current) applyHover(picked)
  }

  const selectAt = async (pointer: Pointer, additive: boolean) =>
    applyPick(await hitTest(pointer), additive)

  const eraseAt = (pointer: Pointer) => {
    const markRect = (item: DraftMark) => {
      switch (item.kind) {
        case 'element':
          return resolveElementRect(item.mark)
        case 'region':
          return toCanvasRect(item.mark.rect, content)
        case 'stroke':
          return strokeCanvasBounds(item.mark, content)
      }
    }
    setDraft((current) => {
      const hit = current.findLast((item) =>
        pointInsideRect(pointer, markRect(item)),
      )
      return hit ? current.filter((item) => item !== hit) : current
    })
  }

  const handlePointerDown: PointerEventHandler<HTMLElement> = (event) => {
    if (mode !== 'annotating' || event.button !== 0) return
    const pointer = readPointer(event)
    event.preventDefault()
    event.stopPropagation()
    if (tool === 'select') return void selectAt(pointer, event.shiftKey)
    if (tool === 'erase') return eraseAt(pointer)
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Synthetic pointer events have no active pointer to capture.
    }
    updateGesture(
      tool === 'region'
        ? {
            kind: 'region',
            start: pointer.normalized,
            current: pointer.normalized,
          }
        : { kind: 'draw', points: [pointer.normalized] },
    )
  }

  const handlePointerMove: PointerEventHandler<HTMLElement> = (event) => {
    if (mode !== 'annotating') return
    const pointer = readPointer(event)
    const gesture = gestureRef.current
    if (!gesture) {
      if (tool === 'select') void hoverAt(pointer)
      return
    }
    event.preventDefault()
    if (gesture.kind === 'region') {
      updateGesture({ ...gesture, current: pointer.normalized })
      return
    }
    const last = gesture.points.at(-1)
    if (
      last &&
      Math.hypot(
        (pointer.normalized.x - last.x) * content.width,
        (pointer.normalized.y - last.y) * content.height,
      ) < 2
    ) {
      return
    }
    updateGesture({
      kind: 'draw',
      points: [...gesture.points, pointer.normalized],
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
    const rect = normalizeRect(gesture.start, gesture.current)
    if (
      rect.width * content.width < MIN_REGION_PX ||
      rect.height * content.height < MIN_REGION_PX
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
          ? (bounds.x + bounds.width / 2 + content.scrollX) / scale
          : undefined,
        y: bounds
          ? (bounds.y + bounds.height / 2 + content.scrollY) / scale
          : undefined,
      })
      .catch(() => {})
  }

  const submitDraft = async (body: string) => {
    const createdId = await onCreateAnnotation({
      marks: draftMarks,
      viewportWidth: Math.max(1, Math.round(viewportWidth)),
      body,
    })
    cancelAnnotating()
    setShowAnnotations(true)
    if (createdId) onActiveThreadChange(createdId)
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
    canSelectElements,
    showAnnotations,
    threads,
    activeThreadId,
    activeThread,
    hoveredThreadId,
    hoveredElement,
    draft: draftMarks,
    hasDraftMarks,
    liveRect:
      liveGesture?.kind === 'region'
        ? toCanvasRect(
            normalizeRect(liveGesture.start, liveGesture.current),
            content,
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
    ) => strokeCanvasPath(points, strokeWidth, content, scale),
    scrollToMarks,
  }
}
