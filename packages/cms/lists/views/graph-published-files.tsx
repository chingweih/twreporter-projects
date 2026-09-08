import { ActionButton } from '@keystar/ui/button'
import { Item, Menu, MenuTrigger } from '@keystar/ui/menu'
import type { controller } from '@keystone-6/core/fields/types/virtual/views'
import type { FieldProps } from '@keystone-6/core/types'
import { graphPublishedFilesSchema } from '../../lib/contracts/graph'

export function Field({ field, value }: FieldProps<typeof controller>) {
  const result = graphPublishedFilesSchema.safeParse(value)
  if (!result.success) return null

  const { config, sources } = result.data
  const files = [{ name: 'config.json', url: config }, ...sources]

  return (
    <MenuTrigger>
      <ActionButton>{field.label}</ActionButton>
      <Menu
        aria-label={field.label}
        items={files}
        onAction={(name) => {
          const file = files.find((item) => item.name === name)
          if (file) void navigator.clipboard.writeText(file.url)
        }}
      >
        {({ name }) => <Item key={name}>Copy {name} link</Item>}
      </Menu>
    </MenuTrigger>
  )
}
