import { ActionGroup, Item } from '@keystar/ui/action-group'
import { Avatar } from '@keystar/ui/avatar'
import { ActionButton } from '@keystar/ui/button'
import { AlertDialog, DialogContainer } from '@keystar/ui/dialog'
import { FieldPrimitive } from '@keystar/ui/field'
import { Icon } from '@keystar/ui/icon'
import { checkIcon } from '@keystar/ui/icon/icons/checkIcon'
import { chevronDownIcon } from '@keystar/ui/icon/icons/chevronDownIcon'
import { chevronUpIcon } from '@keystar/ui/icon/icons/chevronUpIcon'
import { pencilIcon } from '@keystar/ui/icon/icons/pencilIcon'
import { rotateCcwIcon } from '@keystar/ui/icon/icons/rotateCcwIcon'
import { trash2Icon } from '@keystar/ui/icon/icons/trash2Icon'
import { VStack } from '@keystar/ui/layout'
import { css, tokenSchema } from '@keystar/ui/style'
import { Tooltip, TooltipTrigger } from '@keystar/ui/tooltip'
import { Text } from '@keystar/ui/typography'
import type { controller } from '@keystone-6/core/fields/types/virtual/views'
import type { FieldProps } from '@keystone-6/core/types'
import { intlFormatDistance } from 'date-fns'
import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { twreporterColor } from '../../constants/colors'
import { CommentEditor } from './components/comment-editor'
import { IconButton } from './components/icon-button'
import {
  type GraphAnnotationThread,
  isReflowed,
  useGraphAnnotationMutation,
  useGraphAnnotations,
  useGraphAnnotationUI,
} from './use-graph-annotations'

const { color } = tokenSchema

const cardClass = css({
  overflow: 'hidden',
  borderRadius: 6,
  backgroundColor: color.background.surfaceSecondary,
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
  backgroundColor: twreporterColor.neutralGray300,
  color: twreporterColor.neutralGray900,
  fontSize: 13,
  fontWeight: 400,
})

const widthChipClass = css({
  '&&': {
    height: 20,
    paddingInline: 0,
    borderColor: color.background.accentEmphasis,
    backgroundColor: color.background.accent,
    color: color.foreground.accent,
    fontSize: 11,
  },
})

const iconButtonClass = css({
  '&&': { width: 24, minWidth: 24, height: 24, paddingInline: 0 },
})

const commentClass = css({
  position: 'relative',
  display: 'flex',
  alignItems: 'start',
  gap: 8,
  color: color.foreground.neutralEmphasis,
  fontSize: 12,
  lineHeight: 1.5,
  '& > p': {
    flex: 1,
    minWidth: 0,
    margin: 0,
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
  },
  '& > time': { color: color.foreground.neutralTertiary, fontSize: 10 },
  '& > [data-actions]': {
    position: 'absolute',
    top: -2,
    right: 0,
    display: 'flex',
    gap: 2,
    backgroundColor: color.background.surfaceSecondary,
  },
  '&:not(:hover, :focus-within) > [data-actions]': { opacity: 0 },
})

const replyClass = css({
  display: 'flex',
  alignItems: 'start',
  gap: 8,
  padding: '10px 12px',
  borderRadius: '12px 12px 0 0',
  backgroundColor: color.scale.slate5,
})

const avatarClass = css({
  '&&[data-size]': {
    '--avatar-size': '24px',
    '--avatar-text-size': '13px',
    backgroundColor: color.foreground.neutralEmphasis,
  },
  '&& *': { color: color.background.canvas },
})

const UserAvatar = ({ name = '使用者' }: { name: string | undefined }) => (
  <Avatar name={name} alt={name} size="xsmall" UNSAFE_className={avatarClass} />
)

function Comment({
  comment: { id, body, createdAt, author },
  isOwn,
  isFirst,
}: {
  comment: GraphAnnotationThread['comments'][number]
  isOwn: boolean
  isFirst: boolean
}) {
  const { mutate, isPending } = useGraphAnnotationMutation()
  const [isEditing, setIsEditing] = useState(false)
  return (
    <div className={commentClass}>
      <UserAvatar name={author?.name} />
      {isEditing ? (
        <CommentEditor
          autoFocus
          label="編輯留言"
          defaultValue={body}
          onCancel={() => setIsEditing(false)}
          onSubmit={async (next) => {
            const saved = await mutate('updateComment', {
              id,
              data: { body: next },
            })
            if (saved) setIsEditing(false)
            return saved !== null
          }}
        />
      ) : (
        <>
          <p>{body}</p>
          <time dateTime={createdAt} title={author?.name}>
            {intlFormatDistance(new Date(createdAt), new Date(), {
              locale: 'zh-TW',
            })}
          </time>
          {isOwn && (
            <div data-actions>
              <IconButton
                label="編輯留言"
                icon={pencilIcon}
                onPress={() => setIsEditing(true)}
                UNSAFE_className={iconButtonClass}
              />
              {!isFirst && (
                <IconButton
                  label="刪除回覆"
                  icon={trash2Icon}
                  isDisabled={isPending}
                  onPress={() => void mutate('deleteComment', { id })}
                  UNSAFE_className={iconButtonClass}
                />
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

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
  const { id, marks, viewportWidth, resolvedAt, comments } = thread
  const { mutate, isPending } = useGraphAnnotationMutation()
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)
  const isExpanded = id === ui.activeThreadId
  const label = marks.elements[0]?.label
  const cardRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (isExpanded) {
      cardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [isExpanded])

  return (
    <div ref={cardRef} className={cardClass}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the hover only highlights the marks. */}
      <div
        className={headerClass}
        data-hovered={id === ui.hoveredThreadId}
        onMouseEnter={() => ui.update({ hoveredThreadId: id })}
        onMouseLeave={() => ui.update({ hoveredThreadId: null })}
      >
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={() => ui.update({ activeThreadId: isExpanded ? null : id })}
        >
          <span className={badgeClass}>
            {resolvedAt ? <Icon src={checkIcon} size="small" /> : index + 1}
          </span>
          <Text truncate size="medium" weight="semibold" color="inherit">
            {label?.includes(' · ') ? label : comments[0]?.body}
          </Text>
        </button>
        {isReflowed(thread, ui.width) && (
          <TooltipTrigger delay={400}>
            <ActionButton
              onPress={() => {
                ui.setViewportWidth(viewportWidth)
                ui.update({ activeThreadId: id })
              }}
              UNSAFE_className={widthChipClass}
            >
              {viewportWidth}px
            </ActionButton>
            <Tooltip>在 {viewportWidth}px 寬度留言</Tooltip>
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
                if (saved) ui.update({ activeThreadId: null })
              }}
              UNSAFE_className={iconButtonClass}
            />
            <IconButton
              label="刪除留言串"
              icon={trash2Icon}
              isDisabled={isPending}
              onPress={() => setIsConfirmingDelete(true)}
              UNSAFE_className={iconButtonClass}
            />
          </>
        )}
        <Icon
          src={isExpanded ? chevronDownIcon : chevronUpIcon}
          size="small"
          color="neutralSecondary"
        />
      </div>

      {isExpanded && (
        <>
          <VStack gap="regular" padding="medium">
            {comments.map((comment, commentIndex) => (
              <Comment
                key={comment.id}
                comment={comment}
                isOwn={!!currentUser && comment.author?.id === currentUser.id}
                isFirst={commentIndex === 0}
              />
            ))}
          </VStack>
          <div className={replyClass}>
            <UserAvatar name={currentUser?.name} />
            <CommentEditor
              label="回覆"
              onSubmit={async (body) => {
                const annotation = { connect: { id } }
                const data = { annotation, body }
                return (await mutate('createComment', { data })) !== null
              }}
            />
          </div>
        </>
      )}

      <DialogContainer onDismiss={() => setIsConfirmingDelete(false)}>
        {isConfirmingDelete && (
          <AlertDialog
            title="刪除留言串"
            tone="critical"
            cancelLabel="取消"
            primaryActionLabel="刪除"
            onPrimaryAction={async () => {
              const saved = await mutate('deleteThread', { id })
              if (saved) ui.update({ activeThreadId: null })
            }}
          >
            這則留言和所有回覆都會刪除，無法復原。
          </AlertDialog>
        )}
      </DialogContainer>
    </div>
  )
}

export function Field({ field, itemValue }: FieldProps<typeof controller>) {
  const graphId = z.string().catch('').parse(itemValue.id)
  const ui = useGraphAnnotationUI(graphId)
  const { currentUser, ...threads } = useGraphAnnotations(graphId)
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
            })
          }
        >
          <Item key="open">未解決 {threads.open.length}</Item>
          <Item key="resolved">已解決 {threads.resolved.length}</Item>
        </ActionGroup>
        {threads[ui.filter].length === 0 && (
          <Text size="small" color="neutralSecondary">
            沒有{ui.filter === 'open' ? '未解決' : '已解決'}的留言
          </Text>
        )}
        {threads[ui.filter].map((thread, index) => (
          <ThreadCard
            key={thread.id}
            thread={thread}
            index={index}
            currentUser={currentUser}
            ui={ui}
          />
        ))}
      </VStack>
    </FieldPrimitive>
  )
}
