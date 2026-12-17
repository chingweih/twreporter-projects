import { Avatar } from '@keystar/ui/avatar'
import { pencilIcon } from '@keystar/ui/icon/icons/pencilIcon'
import { trash2Icon } from '@keystar/ui/icon/icons/trash2Icon'
import { css, tokenSchema } from '@keystar/ui/style'
import { Text } from '@keystar/ui/typography'
import { intlFormatDistance } from 'date-fns'
import { useState } from 'react'
import {
  type GraphAnnotationThread,
  useGraphAnnotationMutation,
} from '../use-graph-annotations'
import { CommentEditor } from './comment-editor'
import { IconButton } from './icon-button'

const { color } = tokenSchema

const commentClass = css({
  display: 'flex',
  alignItems: 'start',
  gap: 8,
  color: color.foreground.neutralEmphasis,
  fontSize: 13,
  lineHeight: 1.55,
  '& header': {
    display: 'flex',
    alignItems: 'center',
    minHeight: 26,
    gap: 6,
    minWidth: 0,
  },
  '& time': {
    flexShrink: 0,
    fontSize: 11,
    color: color.foreground.neutralSecondary,
  },
  '& p': {
    margin: '2px 0 0',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  },
  '& [data-actions]': {
    display: 'flex',
    gap: 2,
    marginInlineStart: 'auto',
  },
  '@media (hover: hover) and (pointer: fine)': {
    '&:not(:hover, :focus-within) [data-actions]': {
      opacity: 0,
      pointerEvents: 'none',
    },
  },
})

const avatarClass = css({
  '&&[data-size]': {
    '--avatar-size': '24px',
    '--avatar-text-size': '13px',
    backgroundColor: color.foreground.neutralEmphasis,
  },
  '&& *': { color: color.background.canvas },
})

export const UserAvatar = ({
  name = '使用者',
}: {
  name: string | undefined
}) => (
  <Avatar name={name} alt={name} size="xsmall" UNSAFE_className={avatarClass} />
)

export function AnnotationComment({
  comment: { id, body, createdAt, author },
  isOwn,
  onDelete,
}: {
  comment: GraphAnnotationThread['comments'][number]
  isOwn: boolean
  onDelete?: () => void
}) {
  const { mutate, isPending } = useGraphAnnotationMutation()
  const date = new Date(createdAt)
  const [isEditing, setIsEditing] = useState(false)
  return (
    <article className={commentClass}>
      <UserAvatar name={author?.name} />
      {isEditing ? (
        <CommentEditor
          autoFocus
          label="編輯留言"
          isPending={isPending}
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
        <div style={{ flex: 1, minWidth: 0 }}>
          <header>
            <Text truncate size="small" weight="semibold">
              {author?.name ?? '使用者'}
            </Text>
            <time dateTime={createdAt} title={date.toLocaleString('zh-TW')}>
              {intlFormatDistance(date, new Date(), {
                locale: 'zh-TW',
              })}
            </time>
            {isOwn && (
              <div data-actions>
                <IconButton
                  label="編輯留言"
                  icon={pencilIcon}
                  isDisabled={isPending}
                  onPress={() => setIsEditing(true)}
                  compact
                />
                {onDelete && (
                  <IconButton
                    label="刪除回覆"
                    icon={trash2Icon}
                    isDisabled={isPending}
                    onPress={onDelete}
                    compact
                  />
                )}
              </div>
            )}
          </header>
          <p>{body}</p>
        </div>
      )}
    </article>
  )
}
