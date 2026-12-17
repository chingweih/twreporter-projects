import { FieldPrimitive } from '@keystar/ui/field'
import { VStack } from '@keystar/ui/layout'
import { css, tokenSchema } from '@keystar/ui/style'
import { Text } from '@keystar/ui/typography'
import type { controller } from '@keystone-6/core/fields/types/virtual/views'
import type { FieldProps } from '@keystone-6/core/types'
import { illustrationDraftPreviewSchema } from '../../lib/contracts/illustration'

export function Field({ field, value }: FieldProps<typeof controller>) {
  const result = illustrationDraftPreviewSchema.safeParse(value)
  if (!result.success || result.data.length === 0) {
    return (
      <FieldPrimitive label={field.label} description={field.description}>
        <Text size="small" color="neutralSecondary">
          No draft images yet. Create the item or press Refresh.
        </Text>
      </FieldPrimitive>
    )
  }

  return (
    <FieldPrimitive label={field.label} description={field.description}>
      <VStack gap="large">
        {result.data.map(({ viewport, url, fetchedAt, error }) => (
          <VStack key={viewport} gap="small">
            <Text size="small" weight="semibold">
              {viewport}
            </Text>
            {error ? (
              <Text size="small" color="critical">
                {error}
              </Text>
            ) : (
              // biome-ignore lint/performance/noImgElement: draft preview from local storage
              <img
                alt={`${viewport} draft`}
                src={url}
                className={css({
                  maxWidth: '100%',
                  height: 'auto',
                  border: `${tokenSchema.size.border.regular} solid ${tokenSchema.color.border.neutral}`,
                })}
              />
            )}
            <Text size="small" color="neutralSecondary">
              Fetched {fetchedAt}
            </Text>
          </VStack>
        ))}
      </VStack>
    </FieldPrimitive>
  )
}
