import { Icon } from '@keystar/ui/icon'
import { chevronRightIcon } from '@keystar/ui/icon/icons/chevronRightIcon'
import { css, tokenSchema } from '@keystar/ui/style'
import type { ReactNode } from 'react'

const disclosureClass = css({
  '& > summary': {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    padding: '2px 4px',
    marginInlineStart: -4,
    borderRadius: 4,
    color: tokenSchema.color.foreground.neutralSecondary,
    fontSize: 12,
    fontWeight: tokenSchema.typography.fontWeight.medium,
    listStyle: 'none',
    cursor: 'pointer',
    '&::-webkit-details-marker': { display: 'none' },
    '&:hover': { color: tokenSchema.color.foreground.neutral },
    '&:focus-visible': {
      outline: `${tokenSchema.size.alias.focusRing} solid ${tokenSchema.color.alias.focusRing}`,
      outlineOffset: tokenSchema.size.alias.focusRingGap,
    },
    '& > svg': { transition: 'transform 120ms ease' },
  },
  '&[open] > summary': {
    marginBottom: tokenSchema.size.space.small,
    '& > svg': { transform: 'rotate(90deg)' },
  },
  '& textarea': {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: 12,
    maxHeight: 280,
    overflowY: 'auto',
  },
})

/** A collapsed section holding a raw JSON editor. */
export function JsonDisclosure({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <details className={disclosureClass}>
      <summary>
        <Icon src={chevronRightIcon} size="small" />
        <span>{label}</span>
      </summary>
      {children}
    </details>
  )
}
