import { ActionButton } from '@keystar/ui/button'
import { FieldPrimitive } from '@keystar/ui/field'
import { Icon } from '@keystar/ui/icon'
import { copyIcon } from '@keystar/ui/icon/icons/copyIcon'
import { VStack } from '@keystar/ui/layout'
import { TextField } from '@keystar/ui/text-field'
import type { controller } from '@keystone-6/core/fields/types/virtual/views'
import type { FieldProps } from '@keystone-6/core/types'
import { graphPublishedFilesSchema } from '../../lib/contracts/graph'

export function Field({ field, value }: FieldProps<typeof controller>) {
  const result = graphPublishedFilesSchema.safeParse(value)
  if (!result.success) return null

  const { config, sources } = result.data

  return (
    <FieldPrimitive label={field.label} description={field.description}>
      <VStack gap="regular">
        {[{ name: 'config.json', url: config }, ...sources].map(
          ({ name, url }) => (
            <TextField
              key={name}
              endElement={
                <ActionButton
                  aria-label={`Copy ${name} URL`}
                  prominence="low"
                  onPress={() => void navigator.clipboard.writeText(url)}
                >
                  <Icon src={copyIcon} />
                </ActionButton>
              }
              isReadOnly
              label={name}
              value={url}
            />
          ),
        )}
      </VStack>
    </FieldPrimitive>
  )
}
