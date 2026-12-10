import { ActionButton, ToggleButton } from '@keystar/ui/button'
import { Icon } from '@keystar/ui/icon'
import { Tooltip, TooltipTrigger } from '@keystar/ui/tooltip'
import type { ComponentProps } from 'react'

export function IconButton({
  label,
  tooltip = label,
  icon,
  ...props
}: ComponentProps<typeof ToggleButton> & {
  label: string
  tooltip?: string
  icon: ComponentProps<typeof Icon>['src']
}) {
  const Button = props.isSelected === undefined ? ActionButton : ToggleButton
  return (
    <TooltipTrigger delay={400}>
      <Button prominence="low" aria-label={label} {...props}>
        <Icon src={icon} size="small" />
      </Button>
      <Tooltip>{tooltip}</Tooltip>
    </TooltipTrigger>
  )
}
