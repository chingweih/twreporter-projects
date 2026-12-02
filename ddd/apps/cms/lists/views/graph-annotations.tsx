import { ActionGroup, Item } from '@keystar/ui/action-group'
import { ActionButton } from '@keystar/ui/button'
import { AlertDialog, DialogContainer } from '@keystar/ui/dialog'
import { FieldPrimitive } from '@keystar/ui/field'
import { Icon } from '@keystar/ui/icon'
import { checkIcon } from '@keystar/ui/icon/icons/checkIcon'
import { chevronDownIcon } from '@keystar/ui/icon/icons/chevronDownIcon'
import { chevronRightIcon } from '@keystar/ui/icon/icons/chevronRightIcon'
import { rotateCcwIcon } from '@keystar/ui/icon/icons/rotateCcwIcon'
import { trash2Icon } from '@keystar/ui/icon/icons/trash2Icon'
import { HStack, VStack } from '@keystar/ui/layout'
import { css, tokenSchema } from '@keystar/ui/style'
import { Tooltip, TooltipTrigger } from '@keystar/ui/tooltip'
import { Text } from '@keystar/ui/typography'
import type { controller } from '@keystone-6/core/fields/types/virtual/views'
import type { FieldProps } from '@keystone-6/core/types'
import { Activity, useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { AnnotationComment, UserAvatar } from './components/annotation-comment'
import { CommentEditor } from './components/comment-editor'
import { IconButton } from './components/icon-button'
import {
  type GraphAnnotationThread,
  marksAtWidth,
  threadTitle,
  useGraphAnnotationMutation,
  useGraphAnnotations,
  useGraphAnnotationUI,
} from './use-graph-annotations'

const { color } = tokenSchema

const cardClass = css({
  overflow: 'hidden',
  borderRadius: 8,
  backgroundColor: color.background.surfaceSecondary,
  '&[data-active=true]': {
    boxShadow: `inset 0 0 0 1px ${color.border.neutral}`,
    backgroundColor: color.background.surface,
  },
})

const headerClass = css({
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '10px 12px',
  color: color.foreground.neutralEmphasis,
  '&[data-hovered=true]': {
    backgroundColor: color.background.surfaceTertiary,
  },
  '&:has([aria-expanded=true])': {
    backgroundColor: color.background.accent,
  },
  // The toggle covers the header, and the actions sit above it.
  '& > [aria-expanded]': {
    display: 'flex',
    flex: 1,
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
    padding: 0,
    border: 0,
    background: 'none',
    color: 'inherit',
    font: 'inherit',
    fontSize: 16,
    fontWeight: 600,
    lineHeight: 1.5,
    textAlign: 'start',
    cursor: 'pointer',
    '&::after': { content: '""', position: 'absolute', inset: 0 },
    '&:focus-visible': {
      outline: 'none',
      '&::after': {
        outline: `2px solid ${color.alias.focusRing}`,
        outlineOffset: -2,
        borderRadius: 8,
      },
    },
  },
  '& > :not([aria-expanded], svg)': { zIndex: 1 },
})

const badgeClass = css({
  display: 'grid',
  flexShrink: 0,
  placeItems: 'center',
  width: 24,
  height: 24,
  borderRadius: 12,
  backgroundColor: color.scale.slate6,
  fontSize: 13,
  fontWeight: 600,
  '[aria-expanded=true] &, [data-hovered=true] &': {
    backgroundColor: color.background.accentEmphasis,
    color: color.foreground.onEmphasis,
  },
})

const widthChipClass = css({
  '&&': {
    height: 26,
    paddingInline: 6,
    borderColor: color.background.accentEmphasis,
    backgroundColor: color.background.accent,
    color: color.foreground.accent,
    fontSize: 12,
  },
})

const replyClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '0 12px 12px',
})

function ThreadCard({
  thread,
  index,
  currentUser,
  ui,
}: {
  thread: GraphAnnotationThread
  index: number
  currentUser: ReturnType<typeof useGraphAnnotations>['currentUser']
  ui: ReturnType<typeof useGraphAnnotationUI>
}) {
  const { id, viewportWidth, resolvedAt, comments } = thread
  const { mutate, isPending } = useGraphAnnotationMutation()
  const [deleting, setDeleting] = useState<{
    action: 'deleteThread' | 'deleteComment'
    id: string
  } | null>(null)
  const deletingThread = deleting?.action === 'deleteThread'
  const toggle = ui.threadButtonProps(id)
  const isExpanded = toggle['aria-expanded']
  const cardRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (isExpanded) {
      const reducedMotion = matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches
      cardRef.current?.scrollIntoView({
        behavior: reducedMotion ? 'instant' : 'smooth',
        block: 'nearest',
      })
    }
  }, [isExpanded])

  return (
    <div
      ref={cardRef}
      className={cardClass}
      data-active={isExpanded}
      hidden={Boolean(resolvedAt) !== (ui.filter === 'resolved')}
    >
      <div className={headerClass} data-hovered={id === ui.hoveredThreadId}>
        <button type="button" {...toggle}>
          <span className={badgeClass}>
            {resolvedAt ? <Icon src={checkIcon} size="small" /> : index + 1}
          </span>
          <Text truncate size="medium" weight="semibold" color="inherit">
            {threadTitle(thread)}
          </Text>
        </button>
        {marksAtWidth(thread, ui.width).isReflowed && (
          <TooltipTrigger delay={400}>
            <ActionButton
              aria-label={`切換至 ${viewportWidth}px 查看標註`}
              onPress={() => ui.showAtWidth(id, viewportWidth)}
              UNSAFE_className={widthChipClass}
            >
              {viewportWidth}px
            </ActionButton>
            <Tooltip>切換至 {viewportWidth}px 查看標註</Tooltip>
          </TooltipTrigger>
        )}
        {isExpanded && (
          <>
            <IconButton
              label={resolvedAt ? '重新開啟' : '標為已解決'}
              icon={resolvedAt ? rotateCcwIcon : checkIcon}
              isDisabled={isPending}
              onPress={async () => {
                const data = {
                  resolvedAt: resolvedAt ? null : new Date().toISOString(),
                }
                const saved = await mutate('updateThread', { id, data })
                if (saved) ui.dismissThread(id)
              }}
              compact
            />
            <IconButton
              label="刪除留言串"
              icon={trash2Icon}
              isDisabled={isPending}
              onPress={() => setDeleting({ action: 'deleteThread', id })}
              compact
            />
          </>
        )}
        <Icon
          src={isExpanded ? chevronDownIcon : chevronRightIcon}
          size="small"
          color="neutralSecondary"
        />
      </div>

      <Activity mode={isExpanded ? 'visible' : 'hidden'}>
        <div id={toggle['aria-controls']}>
          <VStack gap="regular" padding="medium">
            {comments.map((comment, commentIndex) => (
              <AnnotationComment
                key={comment.id}
                comment={comment}
                isOwn={!!currentUser && comment.author?.id === currentUser.id}
                onDelete={
                  commentIndex === 0
                    ? undefined
                    : () =>
                        setDeleting({ action: 'deleteComment', id: comment.id })
                }
              />
            ))}
          </VStack>
          <div className={replyClass}>
            <UserAvatar name={currentUser?.name} />
            <CommentEditor
              label="回覆"
              isPending={isPending}
              onSubmit={async (body) => {
                const annotation = { connect: { id } }
                const data = { annotation, body }
                return (await mutate('createComment', { data })) !== null
              }}
            />
          </div>
        </div>
      </Activity>

      <DialogContainer onDismiss={() => setDeleting(null)}>
        {deleting && (
          <AlertDialog
            title={deletingThread ? '刪除留言串' : '刪除回覆'}
            tone="critical"
            autoFocusButton="cancel"
            cancelLabel="取消"
            primaryActionLabel="刪除"
            onPrimaryAction={async () => {
              const saved = await mutate(deleting.action, { id: deleting.id })
              if (saved && deletingThread) ui.dismissThread(id)
            }}
          >
            {deletingThread
              ? '這則留言和所有回覆都會刪除，無法復原。'
              : '刪除這則回覆後就無法復原。'}
          </AlertDialog>
        )}
      </DialogContainer>
    </div>
  )
}

export function Field({ field, itemValue }: FieldProps<typeof controller>) {
  const graphId = z.string().catch('').parse(itemValue.id)
  const ui = useGraphAnnotationUI(graphId)
  const { currentUser, loading, error, refetch, ...threads } =
    useGraphAnnotations(graphId)
  return (
    <FieldPrimitive label={field.label} description={field.description}>
      <VStack gap="regular">
        <ActionGroup
          aria-label="留言狀態"
          density="compact"
          prominence="low"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[ui.filter]}
          onAction={(key) =>
            ui.update({
              filter: key === 'resolved' ? 'resolved' : 'open',
              activeThreadId: null,
              hoveredThreadId: null,
            })
          }
        >
          <Item key="open">未解決 {threads.open.length}</Item>
          <Item key="resolved">已解決 {threads.resolved.length}</Item>
        </ActionGroup>
        {error && (
          <HStack gap="regular" alignItems="center">
            <Text size="small" color="critical">
              無法載入留言。
            </Text>
            <ActionButton
              isDisabled={loading}
              onPress={() => void refetch().catch(() => {})}
            >
              重試
            </ActionButton>
          </HStack>
        )}
        {!error && threads[ui.filter].length === 0 && (
          <Text size="small" color="neutralSecondary">
            {loading
              ? '載入留言中…'
              : ui.filter === 'resolved'
                ? '沒有已解決的留言。'
                : '沒有未解決的留言。用預覽上方的工具選取元素、框選或手繪，就能留言。'}
          </Text>
        )}
        {[threads.open, threads.resolved].flatMap((group) =>
          group.map((thread, index) => (
            <ThreadCard
              key={thread.id}
              thread={thread}
              index={index}
              currentUser={currentUser}
              ui={ui}
            />
          )),
        )}
      </VStack>
    </FieldPrimitive>
  )
}
