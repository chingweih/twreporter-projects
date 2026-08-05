import type { FieldProps } from '@keystone-6/core/types'
import type { controller } from '@keystone-6/core/fields/types/json/views'
import { TextArea } from '@keystar/ui/text-field'
import { Text } from '@keystar/ui/typography'
import React from 'react'

export function Field({ field, onChange, value }: FieldProps<typeof controller>) {
  return (
    <details>
      <summary><Text weight="medium">{field.label}</Text></summary>
      <TextArea
        aria-label={field.label}
        isDisabled={!onChange}
        minHeight="scale.2400"
        marginTop="regular"
        value={value}
        onChange={onChange}
      />
    </details>
  )
}
