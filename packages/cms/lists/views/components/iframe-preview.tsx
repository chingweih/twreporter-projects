import { useAnnotation } from '@data-reporter/annotation'
import {
  autoUpdate,
  flip,
  offset,
  shift,
  useFloating,
} from '@floating-ui/react-dom'
import { VStack } from '@keystar/ui/layout'
import { css, tokenSchema } from '@keystar/ui/style'
import { Text } from '@keystar/ui/typography'
import {
  type ComponentProps,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
} from 'react'
import { twreporterColor } from '../../../constants/colors'
import {
  isReflowed,
  useGraphAnnotationMutation,
  useGraphAnnotations,
  useGraphAnnotationUI,
} from '../use-graph-annotations'
import { AnnotationOverlay } from './annotation-overlay'
import { CommentEditor } from './comment-editor'
import { PreviewToolbar } from './preview-toolbar'

const { color } = tokenSchema

const frameClass = css({
  position: 'relative',
  isolation: 'isolate',
  height: 'clamp(320px, calc(100dvh - 356px), 820px)',
  overflow: 'hidden',
  border: `1px solid ${color.border.muted}`,
  borderRadius: tokenSchema.size.radius.regular,
  backgroundColor: color.background.canvas,
})

const loadingClass = css({
  position: 'absolute',
  inset: 0,
  display: 'grid',
  placeItems: 'center',
  backgroundColor: color.background.canvas,
  color: color.foreground.neutralSecondary,
  fontSize: 13,
  pointerEvents: 'none',
})

const composerClass = css({
  display: 'grid',
  gap: 6,
  width: 'min(340px, 100% - 16px)',
  padding: 8,
  borderRadius: 12,
  backgroundColor: color.scale.slate5,
  boxShadow: '0 4px 24px rgba(0, 0, 0, 0.3)',
})

export function IframePreview({
  graphId,
  iframe,
  revision,
  isReady,
  toolbarActions,
  ...props
}: ComponentProps<'iframe'> & {
  graphId: string
  iframe: HTMLIFrameElement | null
  /** A new revision reloads the page and keeps the zoom and the draft. */
  revision: number
  isReady: boolean
  toolbarActions: ReactNode
}) {
  const ui = useGraphAnnotationUI(graphId)
  const { width, scale, activeThreadId } = ui
  const threads = useGraphAnnotations(graphId)[ui.filter]
  const visibleThreads = ui.areMarksVisible ? threads : []
  const { mutate } = useGraphAnnotationMutation()
  const containerRef = useRef<HTMLDivElement>(null)

  const measure = useEffectEvent(({ width, height }: DOMRectReadOnly) =>
    ui.update({
      containerWidth: Math.round(width),
      containerHeight: Math.floor(height),
    }),
  )
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver(
      ([entry]) => entry && measure(entry.contentRect),
    )
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  const annotation = useAnnotation({
    iframe,
    selectors: threads.flatMap(({ marks }) =>
      marks.elements.map(({ selector }) => selector),
    ),
    viewportWidth: width,
    scale,
    onSubmit: async (marks, body) => {
      const id = await mutate('createThread', {
        data: {
          graph: { connect: { id: graphId } },
          marks,
          viewportWidth: width,
          comments: { create: [{ body }] },
        },
      })
      if (id) {
        ui.update({ filter: 'open', activeThreadId: id, areMarksVisible: true })
      }
      return id !== null
    },
    onDismiss: activeThreadId
      ? () => ui.update({ activeThreadId: null })
      : undefined,
  })
  const { documentVersion, draftBounds } = annotation

  const reveal = useEffectEvent(() => {
    const container = containerRef.current
    const thread = threads.find(({ id }) => id === activeThreadId)
    if (!container || !thread) return
    const { marks } = thread
    const bounds = annotation.boundsOf(marks)
    const hasNoElements = marks.elements.length === 0
    if (!bounds || (hasNoElements && isReflowed(thread, width))) return
    annotation.reveal(marks)
    const { x, width: boundsWidth } = annotation.toCanvas(bounds)
    const { scrollLeft, clientWidth } = container
    const isInView =
      x >= scrollLeft && x + boundsWidth <= scrollLeft + clientWidth
    if (!isInView) {
      container.scrollTo({ left: x + (boundsWidth - clientWidth) / 2 })
    }
  })
  useEffect(() => {
    if (!activeThreadId || !width || !documentVersion || !isReady) return
    // The page reflows first when it loads or its width changes.
    const timer = setTimeout(reveal, 150)
    return () => clearTimeout(timer)
  }, [activeThreadId, width, documentVersion, isReady])

  const {
    refs: { setReference, setFloating },
    floatingStyles,
  } = useFloating({
    placement: 'bottom-start',
    whileElementsMounted: autoUpdate,
    middleware: [
      offset(12),
      flip({
        fallbackPlacements: ['left-start', 'top-start', 'bottom-end'],
        padding: 8,
      }),
      shift({ padding: 8, crossAxis: true }),
    ],
  })

  return (
    <VStack gap="small" minWidth={0}>
      <PreviewToolbar
        ui={ui}
        annotation={graphId ? annotation : undefined}
        hasThreads={threads.length > 0}
      >
        {toolbarActions}
      </PreviewToolbar>

      <div className={frameClass}>
        <div
          ref={containerRef}
          style={{
            height: '100%',
            overflowX: 'auto',
            overflowY: 'hidden',
            scrollbarWidth: 'thin',
          }}
        >
          <div
            style={{
              position: 'relative',
              width: ui.canvas.width || '100%',
              height: '100%',
              marginInline: 'auto',
              overflow: 'hidden',
              backgroundColor: twreporterColor.neutralWhite,
            }}
          >
            <iframe
              {...props}
              key={revision}
              style={{
                position: 'absolute',
                width: width || '100%',
                height: `${100 / scale}%`,
                transform: `scale(${scale})`,
                transformOrigin: 'top left',
                border: 0,
              }}
            />
            {annotation.isConnected && (
              <AnnotationOverlay
                annotation={annotation}
                ui={ui}
                threads={visibleThreads}
                draftAnchorRef={setReference}
              />
            )}
          </div>
        </div>

        {!isReady && (
          <div role="status" className={loadingClass}>
            等待圖表載入…
          </div>
        )}

        {draftBounds && (
          <div
            ref={setFloating}
            className={composerClass}
            style={floatingStyles}
          >
            {annotation.draft.elements[0] && (
              <Text size="small" color="neutralSecondary" truncate>
                {annotation.draft.elements[0].label}
              </Text>
            )}
            <CommentEditor
              autoFocus
              label="說明想修改的地方…"
              onSubmit={annotation.submit}
            />
          </div>
        )}
      </div>
    </VStack>
  )
}
