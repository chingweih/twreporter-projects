import { useAnnotation } from '@data-reporter/annotation'
import {
  autoUpdate,
  flip,
  offset,
  shift,
  useFloating,
} from '@floating-ui/react-dom'
import { ActionButton } from '@keystar/ui/button'
import { rotateCcwIcon } from '@keystar/ui/icon/icons/rotateCcwIcon'
import { VStack } from '@keystar/ui/layout'
import { css, tokenSchema } from '@keystar/ui/style'
import { Text } from '@keystar/ui/typography'
import {
  Activity,
  type ComponentProps,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  elementText,
  marksAtWidth,
  useGraphAnnotationMutation,
  useGraphAnnotations,
  useGraphAnnotationUI,
} from '../use-graph-annotations'
import { AnnotationOverlay } from './annotation-overlay'
import { CommentEditor } from './comment-editor'
import { IconButton } from './icon-button'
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

const statusClass = css({
  position: 'absolute',
  inset: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  backgroundColor: color.background.canvas,
  color: color.foreground.neutralSecondary,
  fontSize: 13,
  pointerEvents: 'none',
  '&[data-compact=true]': {
    inset: 'auto 8px 8px',
    flexWrap: 'wrap',
    padding: 6,
    border: `1px solid ${color.border.muted}`,
    borderRadius: 6,
    pointerEvents: 'auto',
  },
})

function PreviewStatus({ onReload }: { onReload?: () => void }) {
  const [delayed, setDelayed] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setDelayed(true), 10_000)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div role="status" className={statusClass} data-compact={delayed}>
      {delayed ? '圖表尚未回應，請檢查預覽網址。' : '等待圖表載入…'}
      {delayed && onReload && (
        <ActionButton onPress={onReload}>重新載入</ActionButton>
      )}
    </div>
  )
}

const composerClass = css({
  boxSizing: 'border-box',
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: 8,
  width: 'min(352px, calc(100% - 16px))',
  padding: 10,
  border: `1px solid ${color.border.muted}`,
  borderRadius: 10,
  backgroundColor: color.background.surface,
  boxShadow: '0 4px 16px rgba(0, 0, 0, 0.14)',
})

export function IframePreview({
  graphId,
  iframe,
  revision,
  isReady,
  onReload,
  toolbarActions,
  ...props
}: ComponentProps<'iframe'> & {
  graphId: string
  iframe: HTMLIFrameElement | null
  /** A new revision reloads the page and keeps the zoom and the draft. */
  revision: number
  isReady: boolean
  onReload?: () => void
  toolbarActions: ReactNode
}) {
  const ui = useGraphAnnotationUI(graphId)
  const { width, scale, activeThreadId } = ui
  const threads = useGraphAnnotations(graphId)[ui.filter]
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

  const selectors = useMemo(
    () =>
      threads.flatMap(({ marks }) =>
        marks.elements.map(({ selector }) => selector),
      ),
    [threads],
  )
  const annotation = useAnnotation({
    iframe,
    selectors,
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
      ? () => ui.dismissThread(activeThreadId)
      : undefined,
  })
  const { documentVersion, draftBounds, restoreWidth } = annotation

  const reveal = useEffectEvent(() => {
    const container = containerRef.current
    const thread = threads.find(({ id }) => id === activeThreadId)
    if (!container || !thread) return
    const { marks } = marksAtWidth(thread, width)
    const bounds = annotation.reveal(marks)
    if (!bounds) return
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
        <IconButton
          label="重新載入預覽"
          icon={rotateCcwIcon}
          isDisabled={!onReload}
          onPress={onReload}
        />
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
              backgroundColor: color.scale.white,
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
                threads={ui.areMarksVisible ? threads : []}
                draftAnchorRef={setReference}
              />
            )}
          </div>
        </div>

        {!isReady && <PreviewStatus key={revision} onReload={onReload} />}

        {isReady && restoreWidth !== null && (
          <div className={statusClass} data-compact role="status">
            標註草稿保留在原本的寬度。
            <ActionButton onPress={() => ui.setViewportWidth(restoreWidth)}>
              回到 {restoreWidth}px
            </ActionButton>
            <ActionButton
              prominence="low"
              isDisabled={annotation.isSubmitting}
              onPress={() => annotation.selectTool(null)}
            >
              捨棄草稿
            </ActionButton>
          </div>
        )}

        {(annotation.tool || restoreWidth !== null) && (
          <Activity mode={draftBounds ? 'visible' : 'hidden'}>
            <div
              ref={setFloating}
              className={composerClass}
              style={floatingStyles}
            >
              <Text size="small" color="neutralSecondary" truncate>
                {elementText(annotation.draft.elements[0]?.label) || '新增留言'}
              </Text>
              <CommentEditor
                autoFocus
                label="說明想修改的地方…"
                isPending={annotation.isSubmitting}
                onCancel={() => annotation.selectTool(null)}
                onSubmit={annotation.submit}
              />
            </div>
          </Activity>
        )}
      </div>
    </VStack>
  )
}
