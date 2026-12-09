import { isReflowedAtWidth } from '@data-reporter/annotation'
import { ActionGroup, Item } from '@keystar/ui/action-group'
import { Avatar } from '@keystar/ui/avatar'
import { ActionButton, Button } from '@keystar/ui/button'
import { FieldPrimitive } from '@keystar/ui/field'
import { Icon } from '@keystar/ui/icon'
import { arrowUpCircleIcon } from '@keystar/ui/icon/icons/arrowUpCircleIcon'
import { checkIcon } from '@keystar/ui/icon/icons/checkIcon'
import { chevronDownIcon } from '@keystar/ui/icon/icons/chevronDownIcon'
import { chevronUpIcon } from '@keystar/ui/icon/icons/chevronUpIcon'
import { pencilIcon } from '@keystar/ui/icon/icons/pencilIcon'
import { rotateCcwIcon } from '@keystar/ui/icon/icons/rotateCcwIcon'
import { trash2Icon } from '@keystar/ui/icon/icons/trash2Icon'
import { css, tokenSchema } from '@keystar/ui/style'
import { Tooltip, TooltipTrigger } from '@keystar/ui/tooltip'
import type { controller } from '@keystone-6/core/fields/types/virtual/views'
import type { FieldProps } from '@keystone-6/core/types'
import { type ComponentProps, useEffect, useRef, useState } from 'react'
import TextareaAutosize from 'react-textarea-autosize'
import { z } from 'zod'
import { twreporterColor } from '../../constants/colors'
import {
  annotationTextareaStyle,
  isPlainEnterSubmit,
} from './components/annotation-overlay'
import {
  type GraphAnnotationComment,
  type GraphAnnotationThread,
  useGraphAnnotations,
  useGraphAnnotationUIState,
} from './use-graph-annotations'

const PANEL = tokenSchema.color.background.surfaceSecondary
const PANEL_HOVER = tokenSchema.color.background.surfaceTertiary
const TEXT = tokenSchema.color.foreground.neutralEmphasis
const TEXT_FAINT = tokenSchema.color.foreground.neutralTertiary
const DANGER = tokenSchema.color.foreground.critical

const commentRowClass = css({
  position: 'relative',
  display: 'grid',
  gridTemplateColumns: '24px minmax(0, 1fr) auto',
  columnGap: 8,
  alignItems: 'start',
  '& [data-actions]': { display: 'none' },
  '&:hover [data-actions], &:focus-within [data-actions]': { display: 'flex' },
})

const avatarClass = css({
  '&&[data-size]': {
    '--avatar-size': '24px',
    '--avatar-text-size': '13px',
    backgroundColor: tokenSchema.color.foreground.neutralEmphasis,
  },
  '&& *': { color: tokenSchema.color.background.canvas },
})

const iconActionClass = css({
  '&&': { width: 24, minWidth: 24, height: 24, paddingInline: 0 },
})

const compactButtonClass = css({
  '&&': {
    height: 24,
    paddingInline: tokenSchema.size.space.xsmall,
    fontSize: 12,
  },
})

const viewportChipClass = css({
  '&&': {
    height: 20,
    paddingInline: 0,
    borderColor: tokenSchema.color.background.accentEmphasis,
    backgroundColor: tokenSchema.color.background.accent,
    color: tokenSchema.color.foreground.accent,
    fontSize: 11,
    fontVariantNumeric: 'tabular-nums',
  },
})

const threadToggleClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  flex: 1,
  minWidth: 0,
  padding: 0,
  border: 0,
  background: 'none',
  textAlign: 'start',
  cursor: 'pointer',
  '&:focus-visible': {
    outline: `${tokenSchema.size.alias.focusRing} solid ${tokenSchema.color.alias.focusRing}`,
  },
})

function IconAction({
  label,
  icon,
  isDisabled,
  onPress,
}: {
  label: string
  icon: ComponentProps<typeof Icon>['src']
  isDisabled?: boolean
  onPress: () => void
}) {
  return (
    <TooltipTrigger delay={400}>
      <ActionButton
        prominence="low"
        aria-label={label}
        isDisabled={isDisabled}
        onPress={onPress}
        UNSAFE_className={iconActionClass}
      >
        <Icon src={icon} size="small" />
      </ActionButton>
      <Tooltip>{label}</Tooltip>
    </TooltipTrigger>
  )
}

const relativeTimeFormat = new Intl.RelativeTimeFormat('zh-TW', {
  numeric: 'auto',
})

function formatRelativeTime(iso: string): string {
  const timestamp = Date.parse(iso)
  if (!Number.isFinite(timestamp)) return ''
  const seconds = Math.round((timestamp - Date.now()) / 1000)
  if (seconds > -60) return relativeTimeFormat.format(0, 'second')
  const minutes = Math.round(seconds / 60)
  if (minutes > -60) return relativeTimeFormat.format(minutes, 'minute')
  const hours = Math.round(minutes / 60)
  if (hours > -24) return relativeTimeFormat.format(hours, 'hour')
  const days = Math.round(hours / 24)
  if (days > -7) return relativeTimeFormat.format(days, 'day')
  return new Intl.DateTimeFormat('zh-TW', {
    month: 'short',
    day: 'numeric',
  }).format(new Date(timestamp))
}

function CommentRow({
  comment,
  canModify,
  canDelete,
  busy,
  onEdit,
  onDelete,
}: {
  comment: GraphAnnotationComment
  canModify: boolean
  canDelete: boolean
  busy: boolean
  onEdit: (commentId: string, body: string) => Promise<void>
  onDelete: (commentId: string) => Promise<void>
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(comment.body)
  const [saving, setSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const authorName = comment.author?.name ?? '使用者'

  const saveEdit = async () => {
    const trimmed = draft.trim()
    if (!trimmed || saving) return
    setSaving(true)
    setErrorMessage(null)
    try {
      await onEdit(comment.id, trimmed)
      setEditing(false)
    } catch {
      setErrorMessage('無法儲存修改。')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={commentRowClass}>
      <Avatar
        name={authorName}
        alt={authorName}
        size="xsmall"
        UNSAFE_className={avatarClass}
      />
      {editing ? (
        <div style={{ display: 'grid', gap: 6, gridColumn: '2 / 4' }}>
          <TextareaAutosize
            minRows={1}
            maxRows={6}
            dir="auto"
            aria-label="編輯留言"
            disabled={saving}
            value={draft}
            style={{ ...annotationTextareaStyle, fontSize: 12 }}
            onChange={(event) => setDraft(event.currentTarget.value)}
            onKeyDown={(event) => {
              event.stopPropagation()
              if (event.key === 'Escape') {
                event.preventDefault()
                setDraft(comment.body)
                setEditing(false)
                return
              }
              if (isPlainEnterSubmit(event)) {
                event.preventDefault()
                void saveEdit()
              }
            }}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
            <Button
              isDisabled={saving}
              onPress={() => {
                setDraft(comment.body)
                setEditing(false)
              }}
              UNSAFE_className={compactButtonClass}
            >
              取消
            </Button>
            <Button
              tone="accent"
              prominence="high"
              isDisabled={saving || draft.trim().length === 0}
              onPress={() => void saveEdit()}
              UNSAFE_className={compactButtonClass}
            >
              儲存
            </Button>
          </div>
          {errorMessage && (
            <div role="alert" style={{ fontSize: 11, color: DANGER }}>
              {errorMessage}
            </div>
          )}
        </div>
      ) : (
        <>
          <div
            style={{
              fontSize: 12,
              lineHeight: 1.5,
              color: TEXT,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {comment.body}
          </div>
          <time
            dateTime={comment.createdAt}
            title={authorName}
            style={{
              fontSize: 10,
              lineHeight: 1.5,
              letterSpacing: '-0.0025em',
              color: TEXT_FAINT,
              whiteSpace: 'nowrap',
            }}
          >
            {formatRelativeTime(comment.createdAt)}
          </time>
          {(canModify || canDelete) && (
            <div
              data-actions
              style={{
                position: 'absolute',
                top: -2,
                right: 0,
                gap: 2,
                backgroundColor: PANEL,
              }}
            >
              {canModify && (
                <IconAction
                  label="編輯留言"
                  icon={pencilIcon}
                  isDisabled={busy}
                  onPress={() => {
                    setDraft(comment.body)
                    setEditing(true)
                  }}
                />
              )}
              {canDelete && (
                <IconAction
                  label="刪除回覆"
                  icon={trash2Icon}
                  isDisabled={busy}
                  onPress={() => void onDelete(comment.id)}
                />
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function ThreadActions({
  isResolved,
  busy,
  onToggleResolve,
  onDelete,
}: {
  isResolved: boolean
  busy: boolean
  onToggleResolve: () => void
  onDelete: () => void
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  return confirmDelete ? (
    <>
      <Button
        isDisabled={busy}
        onPress={() => setConfirmDelete(false)}
        UNSAFE_className={compactButtonClass}
      >
        取消
      </Button>
      <Button
        tone="critical"
        prominence="high"
        isDisabled={busy}
        onPress={onDelete}
        UNSAFE_className={compactButtonClass}
      >
        刪除
      </Button>
    </>
  ) : (
    <>
      <IconAction
        label={isResolved ? '重新開啟' : '標為已解決'}
        icon={isResolved ? rotateCcwIcon : checkIcon}
        isDisabled={busy}
        onPress={onToggleResolve}
      />
      <IconAction
        label="刪除留言串"
        icon={trash2Icon}
        isDisabled={busy}
        onPress={() => setConfirmDelete(true)}
      />
    </>
  )
}

function ReplyComposer({
  authorName,
  value,
  busy,
  onChange,
  onSubmit,
}: {
  authorName: string
  value: string
  busy: boolean
  onChange: (value: string) => void
  onSubmit: () => void
}) {
  const canSend = value.trim().length > 0 && !busy
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 8,
        padding: '10px 12px',
        borderRadius: '12px 12px 6px 6px',
        backgroundColor: tokenSchema.color.scale.slate5,
      }}
    >
      <Avatar
        name={authorName}
        alt={authorName}
        size="xsmall"
        UNSAFE_className={avatarClass}
      />
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          flex: 1,
          minWidth: 0,
          minHeight: 24,
          paddingInline: '8px 5px',
          borderRadius: 13,
          backgroundColor: tokenSchema.color.background.canvas,
        }}
      >
        <TextareaAutosize
          minRows={1}
          maxRows={6}
          dir="auto"
          aria-label="回覆留言"
          placeholder="回覆"
          disabled={busy}
          value={value}
          style={{
            flex: 1,
            minWidth: 0,
            padding: '3px 0',
            border: 0,
            outline: 'none',
            resize: 'none',
            backgroundColor: 'transparent',
            color: TEXT,
            fontFamily: 'inherit',
            fontSize: 12,
            lineHeight: '18px',
          }}
          onChange={(event) => onChange(event.currentTarget.value)}
          onKeyDown={(event) => {
            event.stopPropagation()
            if (isPlainEnterSubmit(event)) {
              event.preventDefault()
              onSubmit()
            }
          }}
        />
        <IconAction
          label="送出回覆"
          icon={arrowUpCircleIcon}
          isDisabled={!canSend}
          onPress={onSubmit}
        />
      </div>
    </div>
  )
}

function ThreadCard({
  thread,
  index,
  expanded,
  hovered,
  currentUser,
  currentViewportWidth,
  onToggle,
  onHover,
  onJumpViewportWidth,
  onReply,
  onEditComment,
  onDeleteComment,
  onToggleResolve,
  onDeleteAnnotation,
}: {
  thread: GraphAnnotationThread
  index: number
  expanded: boolean
  hovered: boolean
  currentUser: GraphAnnotationComment['author']
  currentViewportWidth: number
  onToggle: () => void
  onHover: (hovered: boolean) => void
  onJumpViewportWidth: (width: number) => void
  onReply: (annotationId: string, body: string) => Promise<void>
  onEditComment: (commentId: string, body: string) => Promise<void>
  onDeleteComment: (commentId: string) => Promise<void>
  onToggleResolve: (annotationId: string, resolved: boolean) => Promise<void>
  onDeleteAnnotation: (annotationId: string) => Promise<void>
}) {
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const isResolved = Boolean(thread.resolvedAt)
  const elementLabel = thread.marks.elements[0]?.label
  const viewportDiffers = isReflowedAtWidth(thread, currentViewportWidth)

  const runBusy = async (action: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setErrorMessage(null)
    try {
      await action()
    } catch {
      setErrorMessage('操作失敗，請再試一次。')
    } finally {
      setBusy(false)
    }
  }

  const submitReply = () => {
    const trimmed = reply.trim()
    if (!trimmed) return
    void runBusy(async () => {
      await onReply(thread.id, trimmed)
      setReply('')
    })
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        borderRadius: 6,
        overflow: 'hidden',
      }}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the inner button is the keyboard target; the row widens the click area. */}
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the inner button handles keyboard activation. */}
      <div
        onClick={onToggle}
        onMouseEnter={() => onHover(true)}
        onMouseLeave={() => onHover(false)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '10px 12px',
          backgroundColor: hovered ? PANEL_HOVER : PANEL,
          cursor: 'pointer',
        }}
      >
        <button
          type="button"
          className={threadToggleClass}
          aria-expanded={expanded}
        >
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              width: 24,
              height: 24,
              borderRadius: 999,
              backgroundColor: isResolved
                ? tokenSchema.color.scale.slate7
                : twreporterColor.neutralGray300,
              color: twreporterColor.neutralGray900,
              fontSize: 13,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {isResolved ? <Icon src={checkIcon} size="small" /> : index + 1}
          </span>
          <span
            style={{
              minWidth: 0,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              fontSize: 16,
              fontWeight: 600,
              lineHeight: 1.5,
              color: TEXT,
            }}
          >
            {elementLabel?.includes(' · ')
              ? elementLabel
              : thread.comments[0]?.body}
          </span>
        </button>

        {/* biome-ignore lint/a11y/noStaticElementInteractions: keeps action clicks from toggling the thread row. */}
        {/* biome-ignore lint/a11y/useKeyWithClickEvents: only stops propagation. */}
        <div
          style={{ display: 'flex', alignItems: 'center', gap: 4 }}
          onClick={(event) => event.stopPropagation()}
        >
          {viewportDiffers && (
            <TooltipTrigger delay={400}>
              <ActionButton
                onPress={() => {
                  onJumpViewportWidth(thread.viewportWidth)
                  if (!expanded) onToggle()
                }}
                UNSAFE_className={viewportChipClass}
              >
                {thread.viewportWidth}px
              </ActionButton>
              <Tooltip>在 {thread.viewportWidth}px 寬度留言</Tooltip>
            </TooltipTrigger>
          )}
          {expanded && (
            <ThreadActions
              isResolved={isResolved}
              busy={busy}
              onToggleResolve={() =>
                void runBusy(() => onToggleResolve(thread.id, !isResolved))
              }
              onDelete={() => void runBusy(() => onDeleteAnnotation(thread.id))}
            />
          )}
        </div>

        <Icon
          src={expanded ? chevronDownIcon : chevronUpIcon}
          size="small"
          color="neutralSecondary"
        />
      </div>

      {expanded && (
        <div style={{ backgroundColor: PANEL }}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              padding: '10px 12px',
            }}
          >
            {thread.comments.map((comment, commentIndex) => {
              const isAuthor =
                currentUser !== null && comment.author?.id === currentUser.id
              return (
                <CommentRow
                  key={comment.id}
                  comment={comment}
                  canModify={isAuthor}
                  canDelete={commentIndex > 0 && isAuthor}
                  busy={busy}
                  onEdit={onEditComment}
                  onDelete={(commentId) =>
                    runBusy(() => onDeleteComment(commentId))
                  }
                />
              )
            })}
            {errorMessage && (
              <div role="alert" style={{ fontSize: 11, color: DANGER }}>
                {errorMessage}
              </div>
            )}
          </div>

          <ReplyComposer
            authorName={currentUser?.name ?? '使用者'}
            value={reply}
            busy={busy}
            onChange={setReply}
            onSubmit={submitReply}
          />
        </div>
      )}
    </div>
  )
}

export function Field({ field, itemValue }: FieldProps<typeof controller>) {
  const graphId = z.string().catch('').parse(itemValue.id)
  const annotations = useGraphAnnotations(graphId)
  const ui = useGraphAnnotationUIState(graphId)
  const threadElsRef = useRef<Map<string, HTMLDivElement>>(new Map())

  useEffect(() => {
    if (!ui.activeThreadId) return
    const target = threadElsRef.current.get(ui.activeThreadId)
    target?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [ui.activeThreadId])

  if (!annotations.enabled) return null

  const visibleThreads =
    ui.filter === 'open' ? annotations.openThreads : annotations.resolvedThreads

  return (
    <FieldPrimitive label={field.label} description={field.description}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <ActionGroup
          aria-label="留言狀態"
          density="compact"
          prominence="low"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[ui.filter]}
          onSelectionChange={(keys) => {
            const [filter] = keys === 'all' ? [] : keys
            if (filter !== 'open' && filter !== 'resolved') return
            ui.setFilter(filter)
            ui.setActiveThreadId(null)
          }}
        >
          <Item key="open">未解決 {annotations.openThreads.length}</Item>
          <Item key="resolved">
            已解決 {annotations.resolvedThreads.length}
          </Item>
        </ActionGroup>

        {visibleThreads.length === 0 ? (
          <div
            style={{
              padding: '2px 4px',
              fontSize: 12,
              color: tokenSchema.color.foreground.neutralSecondary,
            }}
          >
            {ui.filter === 'open' ? '沒有未解決的留言' : '沒有已解決的留言'}
          </div>
        ) : (
          visibleThreads.map((thread, index) => (
            <div
              key={thread.id}
              ref={(node) => {
                if (node) threadElsRef.current.set(thread.id, node)
                else threadElsRef.current.delete(thread.id)
              }}
            >
              <ThreadCard
                thread={thread}
                index={index}
                expanded={thread.id === ui.activeThreadId}
                hovered={ui.hoveredThreadId === thread.id}
                currentUser={annotations.currentUser}
                currentViewportWidth={ui.viewportWidth}
                onToggle={() =>
                  ui.setActiveThreadId(
                    thread.id === ui.activeThreadId ? null : thread.id,
                  )
                }
                onHover={(hovered) =>
                  ui.setHoveredThreadId(hovered ? thread.id : null)
                }
                onJumpViewportWidth={ui.setViewportOverride}
                onReply={annotations.onReply}
                onEditComment={annotations.onEditComment}
                onDeleteComment={annotations.onDeleteComment}
                onToggleResolve={async (annotationId, resolved) => {
                  await annotations.onToggleResolve(annotationId, resolved)
                  if (ui.activeThreadId === annotationId) {
                    ui.setActiveThreadId(null)
                  }
                }}
                onDeleteAnnotation={async (annotationId) => {
                  await annotations.onDeleteAnnotation(annotationId)
                  if (ui.activeThreadId === annotationId) {
                    ui.setActiveThreadId(null)
                  }
                }}
              />
            </div>
          ))
        )}
      </div>
    </FieldPrimitive>
  )
}
