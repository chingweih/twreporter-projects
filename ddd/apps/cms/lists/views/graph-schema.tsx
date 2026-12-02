import { css, tokenSchema } from '@keystar/ui/style'
import { TextArea } from '@keystar/ui/text-field'
import type { controller } from '@keystone-6/core/fields/types/json/views'
import type { FieldProps } from '@keystone-6/core/types'
import { useGraphicSync } from './use-graphic-sync'

export function Field({
  autoFocus,
  field,
  forceValidation,
  itemValue,
  onChange,
  value,
}: FieldProps<typeof controller>) {
  useGraphicSync('schema', { itemValue, onChange })

  return (
    <details
      className={css({
        '& > summary': {
          cursor: 'pointer',
          '&::marker': { color: tokenSchema.color.foreground.neutralSecondary },
        },
      })}
    >
      <summary
        className={css({
          color: tokenSchema.color.foreground.neutral,
          fontSize: tokenSchema.typography.text.small.size,
          fontWeight: tokenSchema.typography.fontWeight.medium,
          padding: 0,
        })}
      >
        {field.label}
      </summary>
      <TextArea
        aria-label={field.label}
        autoFocus={autoFocus}
        description={field.description ?? undefined}
        errorMessage={forceValidation ? 'Invalid JSON' : undefined}
        isReadOnly={!onChange}
        marginTop="medium"
        minHeight="scale.2400"
        value={value}
        onChange={onChange}
      />
    </details>
  )
}
