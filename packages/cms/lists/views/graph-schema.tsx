import { TextArea } from '@keystar/ui/text-field'
import type { controller } from '@keystone-6/core/fields/types/json/views'
import type { FieldProps } from '@keystone-6/core/types'
import { JsonDisclosure } from './components/json-disclosure'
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
    <JsonDisclosure label={field.label}>
      <TextArea
        aria-label={field.label}
        autoFocus={autoFocus}
        description={field.description ?? undefined}
        errorMessage={forceValidation ? 'Invalid JSON' : undefined}
        isReadOnly={!onChange}
        minHeight="scale.2400"
        value={value}
        onChange={onChange}
      />
    </JsonDisclosure>
  )
}
