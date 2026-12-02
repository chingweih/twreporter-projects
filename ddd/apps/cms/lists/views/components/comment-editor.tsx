import { arrowUpCircleIcon } from '@keystar/ui/icon/icons/arrowUpCircleIcon'
import { xIcon } from '@keystar/ui/icon/icons/xIcon'
import { ProgressCircle } from '@keystar/ui/progress'
import { css, tokenSchema } from '@keystar/ui/style'
import { useLayoutEffect, useRef, useState } from 'react'
import TextareaAutosize from 'react-textarea-autosize'
import { IconButton } from './icon-button'

const { color } = tokenSchema

const editorClass = css({
  display: 'flex',
  flex: 1,
  alignItems: 'end',
  minWidth: 0,
  gap: 2,
  padding: '2px 2px 2px 10px',
  border: `1px solid ${color.border.neutral}`,
  borderRadius: 8,
  backgroundColor: color.background.canvas,
  '&:focus-within': {
    borderColor: color.alias.focusRing,
    boxShadow: `0 0 0 1px ${color.alias.focusRing}`,
  },
  '& textarea': {
    flex: 1,
    minWidth: 0,
    padding: '4px 0',
    border: 0,
    outline: 'none',
    resize: 'none',
    background: 'none',
    color: color.foreground.neutralEmphasis,
    font: 'inherit',
    fontSize: 13,
    lineHeight: '20px',
    '&::placeholder': { color: color.foreground.neutralSecondary },
  },
  '& button:last-child:enabled': { color: color.foreground.accent },
  '& [role=progressbar]': { alignSelf: 'center', marginInline: 5 },
})

export function CommentEditor({
  label,
  defaultValue = '',
  autoFocus,
  isPending,
  onSubmit,
  onCancel,
}: {
  label: string
  defaultValue?: string
  autoFocus?: boolean
  isPending: boolean
  onSubmit: (body: string) => Promise<boolean>
  onCancel?: () => void
}) {
  const [body, setBody] = useState(defaultValue)
  const textarea = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    if (autoFocus) textarea.current?.focus({ preventScroll: true })
  }, [autoFocus])

  const isDisabled = isPending || !body.trim()
  const submit = async () => {
    if (isDisabled) return
    if (await onSubmit(body.trim())) setBody('')
  }

  return (
    <div className={editorClass} aria-busy={isPending}>
      <TextareaAutosize
        ref={textarea}
        aria-label={label}
        aria-keyshortcuts="Enter"
        placeholder={label}
        maxRows={6}
        readOnly={isPending}
        value={body}
        onChange={(event) => setBody(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (
            isPending ||
            event.nativeEvent.isComposing ||
            event.nativeEvent.keyCode === 229
          )
            return
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            void submit()
          } else if (event.key === 'Escape' && onCancel) {
            event.preventDefault()
            event.stopPropagation()
            onCancel()
          }
        }}
      />
      {onCancel && (
        <IconButton
          compact
          label="取消"
          tooltip="取消（Esc）"
          icon={xIcon}
          isDisabled={isPending}
          onPress={onCancel}
        />
      )}
      {isPending ? (
        <ProgressCircle aria-label="處理中" size="small" isIndeterminate />
      ) : (
        <IconButton
          compact
          label="送出"
          tooltip="Enter 送出，Shift + Enter 換行"
          icon={arrowUpCircleIcon}
          isDisabled={isDisabled}
          onPress={() => void submit()}
        />
      )}
    </div>
  )
}
