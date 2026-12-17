import { ActionButton } from '@keystar/ui/button'
import { FieldPrimitive } from '@keystar/ui/field'
import { Icon } from '@keystar/ui/icon'
import { copyIcon } from '@keystar/ui/icon/icons/copyIcon'
import { VStack } from '@keystar/ui/layout'
import { TextField } from '@keystar/ui/text-field'
import { Text } from '@keystar/ui/typography'
import type { controller } from '@keystone-6/core/fields/types/virtual/views'
import type { FieldProps } from '@keystone-6/core/types'
import { illustrationPublishedFilesSchema } from '../../lib/contracts/illustration'

export function Field({ field, value }: FieldProps<typeof controller>) {
  const result = illustrationPublishedFilesSchema.safeParse(value)
  if (!result.success || result.data.length === 0) {
    return (
      <FieldPrimitive label={field.label} description={field.description}>
        <Text size="small" color="neutralSecondary">
          Not published yet.
        </Text>
      </FieldPrimitive>
    )
  }

  return (
    <FieldPrimitive label={field.label} description={field.description}>
      <VStack gap="regular">
        {result.data.map(({ name, url }) => (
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
        ))}
      </VStack>
    </FieldPrimitive>
  )
}
