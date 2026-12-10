import { arrowUpCircleIcon } from '@keystar/ui/icon/icons/arrowUpCircleIcon'
import { xIcon } from '@keystar/ui/icon/icons/xIcon'
import { css, tokenSchema } from '@keystar/ui/style'
import { useState } from 'react'
import TextareaAutosize from 'react-textarea-autosize'
import { IconButton } from './icon-button'

/** Enter sends, Shift+Enter breaks the line. */
export function CommentEditor({
  label,
  defaultValue = '',
  autoFocus,
  onSubmit,
  onCancel,
}: {
  label: string
  defaultValue?: string
  autoFocus?: boolean
  onSubmit: (body: string) => Promise<boolean>
  onCancel?: () => void
}) {
  const [body, setBody] = useState(defaultValue)
  const [isPending, setIsPending] = useState(false)
  const isDisabled = isPending || !body.trim()
  const submit = async () => {
    if (isDisabled) return
    setIsPending(true)
    if (await onSubmit(body.trim())) setBody('')
    setIsPending(false)
  }

  return (
    <div
      className={css({
        display: 'flex',
        flex: 1,
        alignItems: 'end',
        minWidth: 0,
        paddingInline: '8px 2px',
        borderRadius: 13,
        backgroundColor: tokenSchema.color.background.canvas,
        '& textarea': {
          flex: 1,
          minWidth: 0,
          padding: '4px 0',
          border: 0,
          outline: 'none',
          resize: 'none',
          background: 'none',
          color: tokenSchema.color.foreground.neutralEmphasis,
          font: 'inherit',
          fontSize: 12,
          lineHeight: '18px',
        },
        '& button': { width: 24, minWidth: 24, height: 26, paddingInline: 0 },
      })}
    >
      <TextareaAutosize
        autoFocus={autoFocus}
        aria-label={label}
        placeholder={label}
        maxRows={6}
        disabled={isPending}
        value={body}
        onChange={(event) => setBody(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing) return
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            void submit()
          } else if (event.key === 'Escape' && onCancel) {
            event.stopPropagation()
            onCancel()
          }
        }}
      />
      {onCancel && <IconButton label="取消" icon={xIcon} onPress={onCancel} />}
      <IconButton
        label="送出"
        icon={arrowUpCircleIcon}
        isDisabled={isDisabled}
        onPress={() => void submit()}
      />
    </div>
  )
}
