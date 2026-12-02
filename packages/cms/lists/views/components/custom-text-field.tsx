import { TextField, type TextFieldProps } from '@keystar/ui/text-field'
import type { controller } from '@keystone-6/core/fields/types/text/views'
import type { FieldProps } from '@keystone-6/core/types'

export function CustomTextField({
  autoFocus,
  field,
  isRequired,
  onChange,
  value,
  ...props
}: FieldProps<typeof controller> &
  Omit<
    TextFieldProps,
    'autoFocus' | 'label' | 'description' | 'isRequired' | 'value' | 'onChange'
  >) {
  const text =
    value.inner.kind === 'value' ? value.inner.value : value.inner.prev

  return (
    <TextField
      autoFocus={autoFocus}
      label={field.label}
      description={field.description}
      isReadOnly={!onChange}
      isRequired={isRequired}
      value={text}
      onChange={(next) => {
        onChange?.({
          ...value,
          inner: {
            kind: 'value',
            value: next,
          },
        })
      }}
      {...props}
    />
  )
}
