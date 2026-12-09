import {
  isReflowedAtWidth,
  type UseAnnotationOptions,
  useAnnotation,
} from '@data-reporter/annotation'
import { VStack } from '@keystar/ui/layout'
import { css, tokenSchema } from '@keystar/ui/style'
import {
  type ComponentProps,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react'
import { twreporterColor } from '../../../constants/colors'
import { AnnotationOverlay, DraftComposer } from './annotation-overlay'
import { PreviewToolbar, type ZoomMode } from './preview-toolbar'

// Delay before the final reveal, so a width jump or document load can reflow first.
const REVEAL_SETTLE_MS = 140

export function IframePreview({
  revision,
  annotation: annotationOptions,
  isReady,
  viewportWidth,
  onViewportWidthChange,
  onMeasuredWidthChange,
  onReload,
  canReload,
  showUrlInput,
  onToggleUrlInput,
  ...props
}: ComponentProps<'iframe'> & {
  revision: number
  annotation: Omit<
    UseAnnotationOptions,
    'viewportWidth' | 'canvasWidth' | 'canvasHeight' | 'scale'
  >
  isReady: boolean
  viewportWidth: number | undefined
  onViewportWidthChange: (width: number | undefined) => void
  onMeasuredWidthChange: (width: number) => void
  onReload: () => void
  canReload: boolean
  showUrlInput: boolean
  onToggleUrlInput: () => void
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [frameElement, setFrameElement] = useState<HTMLDivElement | null>(null)
  const [canvasElement, setCanvasElement] = useState<HTMLDivElement | null>(
    null,
  )
  const [containerSize, setContainerSize] = useState({ width: 0, height: 0 })
  const width = viewportWidth ?? containerSize.width
  // Zoom falls back to fit whenever the viewport width changes.
  const [zoom, setZoom] = useState<{
    readonly mode: ZoomMode
    readonly width: number | undefined
  }>({ mode: 'fit', width: viewportWidth })
  const zoomMode = zoom.width === viewportWidth ? zoom.mode : 'fit'
  const fitScale =
    width > 0 && containerSize.width > 0
      ? Math.min(1, containerSize.width / width)
      : 1
  const scale = zoomMode === 'fit' ? fitScale : zoomMode / 100
  const canvasWidth = width * scale
  const canvasHeight = containerSize.height

  const annotation = useAnnotation({
    ...annotationOptions,
    viewportWidth: width,
    canvasWidth,
    canvasHeight,
    scale,
  })
  const { activeThreadId, documentVersion, layoutRevision } = annotation

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return
      setContainerSize({
        width: Math.round(entry.contentRect.width),
        height: Math.floor(entry.contentRect.height),
      })
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  const notifyMeasuredWidth = useEffectEvent(onMeasuredWidthChange)
  useEffect(() => {
    if (width > 0) notifyMeasuredWidth(width)
  }, [width])

  // Scrolls the active thread into view: once right away, then again after
  // layout settles, unless the user scrolls or clicks first.
  const pendingRevealRef = useRef<string | null>(null)

  const startReveal = useEffectEvent(
    (threadId: string | null, hasDocument: boolean, revealWidth: number) => {
      pendingRevealRef.current = null
      const thread = annotation.threads.find(({ id }) => id === threadId)
      if (
        !thread ||
        revealWidth <= 0 ||
        (thread.marks.elements.length === 0 &&
          isReflowedAtWidth(thread, revealWidth))
      ) {
        return
      }
      pendingRevealRef.current = thread.id
      if (hasDocument) annotation.scrollToMarks(thread.marks)
    },
  )

  const finishReveal = useEffectEvent((threadId: string) => {
    const container = containerRef.current
    const thread = annotation.threads.find(({ id }) => id === threadId)
    if (!container || !thread || pendingRevealRef.current !== threadId) return
    pendingRevealRef.current = null
    annotation.scrollToMarks(thread.marks)
    const bounds = annotation.resolveMarksBounds(thread.marks)
    if (!bounds || bounds.x + bounds.width < 0 || bounds.x > canvasWidth) {
      return
    }
    const padX = Math.min(32, container.clientWidth / 4)
    const left = container.scrollLeft + padX
    const right = container.scrollLeft + container.clientWidth - padX
    if (bounds.x >= left && bounds.x + bounds.width <= right) return
    container.scrollTo({
      left: bounds.x + bounds.width / 2 - container.clientWidth / 2,
      behavior: 'instant',
    })
  })

  useEffect(() => {
    startReveal(activeThreadId, documentVersion > 0, width)
  }, [activeThreadId, documentVersion, width])

  // Every layout change, including a new document, restarts the wait.
  useEffect(() => {
    if (!activeThreadId || pendingRevealRef.current !== activeThreadId) return
    const timer = window.setTimeout(
      () => finishReveal(activeThreadId),
      layoutRevision > 0 ? REVEAL_SETTLE_MS : 0,
    )
    return () => window.clearTimeout(timer)
  }, [activeThreadId, layoutRevision])

  const { subscribeUserInteraction } = annotation
  useEffect(() => {
    const container = containerRef.current
    const cancelReveal = () => {
      pendingRevealRef.current = null
    }
    const events = ['wheel', 'pointerdown', 'touchstart'] as const
    for (const type of events) {
      container?.addEventListener(type, cancelReveal, { passive: true })
    }
    const unsubscribe = subscribeUserInteraction(cancelReveal)
    return () => {
      for (const type of events) {
        container?.removeEventListener(type, cancelReveal)
      }
      unsubscribe()
    }
  }, [subscribeUserInteraction])

  return (
    <VStack gap="small" minWidth={0}>
      <PreviewToolbar
        viewportWidth={viewportWidth}
        width={width}
        zoomMode={zoomMode}
        zoomPercent={Math.round(scale * 100)}
        annotation={annotationOptions.enabled ? annotation : undefined}
        onViewportWidthChange={onViewportWidthChange}
        onZoomModeChange={(mode) => setZoom({ mode, width: viewportWidth })}
        onReload={onReload}
        canReload={canReload}
        showUrlInput={showUrlInput}
        onToggleUrlInput={onToggleUrlInput}
      />

      <div
        ref={setFrameElement}
        className={css({
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
          isolation: 'isolate',
          minWidth: 0,
          height: 'clamp(320px, calc(100dvh - 356px), 820px)',
          border: `1px solid ${tokenSchema.color.border.muted}`,
          borderRadius: tokenSchema.size.radius.regular,
          backgroundColor: tokenSchema.color.background.canvas,
          overflow: 'hidden',
          contain: 'paint',
        })}
      >
        <div
          ref={containerRef}
          className={css({
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            overflowX: 'auto',
            overflowY: 'hidden',
            position: 'relative',
            isolation: 'isolate',
            scrollbarWidth: 'thin',
            scrollbarColor: `${tokenSchema.color.alias.borderIdle} transparent`,
          })}
        >
          <div
            style={{
              width: canvasWidth > 0 ? canvasWidth : '100%',
              height: canvasHeight,
              marginInline: 'auto',
              position: 'relative',
              overflow: 'hidden',
              backgroundColor: twreporterColor.neutralWhite,
            }}
          >
            <iframe
              {...props}
              key={revision}
              style={{
                ...props.style,
                position: 'absolute',
                top: 0,
                left: 0,
                width: width || '100%',
                height: canvasHeight / scale,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
                boxSizing: 'border-box',
                border: 0,
              }}
            />
            {annotationOptions.enabled && canvasWidth > 0 && (
              <AnnotationOverlay
                controller={annotation}
                canvasWidth={canvasWidth}
                canvasHeight={canvasHeight}
                currentViewportWidth={width}
                isReady={isReady}
                onJumpViewportWidth={onViewportWidthChange}
                onCanvasElement={setCanvasElement}
              />
            )}
          </div>
        </div>

        {!isReady && (
          <div
            role="status"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: tokenSchema.color.background.canvas,
              color: tokenSchema.color.foreground.neutralSecondary,
              fontSize: 13,
              pointerEvents: 'none',
              zIndex: 8,
            }}
          >
            等待圖表載入…
          </div>
        )}

        {annotation.mode === 'annotating' && annotation.draftBounds && (
          <DraftComposer
            controller={annotation}
            anchorRect={annotation.draftBounds}
            canvasElement={canvasElement}
            boundaryElement={frameElement}
          />
        )}
      </div>
    </VStack>
  )
}
