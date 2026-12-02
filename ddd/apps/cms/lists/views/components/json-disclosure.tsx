import { Icon } from '@keystar/ui/icon'
import { chevronRightIcon } from '@keystar/ui/icon/icons/chevronRightIcon'
import { css, tokenSchema } from '@keystar/ui/style'
import type { ReactNode } from 'react'

/** A collapsed section holding a raw JSON editor. */
export function JsonDisclosure({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <details
      className={css({
        '& > summary': {
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          color: tokenSchema.color.foreground.neutralSecondary,
          fontSize: 12,
          fontWeight: tokenSchema.typography.fontWeight.medium,
          listStyle: 'none',
          cursor: 'pointer',
          '&:hover': { color: tokenSchema.color.foreground.neutral },
        },
        '&[open] > summary': {
          marginBottom: tokenSchema.size.space.small,
          '& > svg': { transform: 'rotate(90deg)' },
        },
        '& textarea': {
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: 12,
          maxHeight: 280,
        },
      })}
    >
      <summary>
        <Icon src={chevronRightIcon} size="small" />
        {label}
      </summary>
      {children}
    </details>
  )
}
