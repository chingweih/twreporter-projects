import { ActionButton, ToggleButton } from '@keystar/ui/button'
import { Icon } from '@keystar/ui/icon'
import { css } from '@keystar/ui/style'
import { Tooltip, TooltipTrigger } from '@keystar/ui/tooltip'
import type { ComponentProps } from 'react'

const compactClass = css({
  '&&': { width: 28, minWidth: 28, height: 28, paddingInline: 0 },
})

export function IconButton({
  label,
  tooltip = label,
  icon,
  compact,
  ...props
}: ComponentProps<typeof ToggleButton> & {
  label: string
  tooltip?: string
  icon: ComponentProps<typeof Icon>['src']
  compact?: boolean
}) {
  const Button = props.isSelected === undefined ? ActionButton : ToggleButton
  return (
    <TooltipTrigger delay={400}>
      <Button
        prominence="low"
        aria-label={label}
        UNSAFE_className={compact ? compactClass : undefined}
        {...props}
      >
        <Icon src={icon} size="small" />
      </Button>
      <Tooltip>{tooltip}</Tooltip>
    </TooltipTrigger>
  )
}
