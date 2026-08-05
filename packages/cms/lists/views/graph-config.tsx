import Form from '@rjsf/core'
import type { RJSFSchema } from '@rjsf/utils'
import validator from '@rjsf/validator-ajv8'
import type { FieldProps } from '@keystone-6/core/types'
import type { controller } from '@keystone-6/core/fields/types/json/views'
import React from 'react'
import { parse } from '../../lib/parser'

export function Field({ field, itemValue, onChange, value }: FieldProps<typeof controller>) {
  const schema = parse(itemValue.schema, JSON.parse, {}) as RJSFSchema
  const formData = parse(value, JSON.parse, {})

  return (
    <div>
      <label>{field.label}</label>
      <Form
        schema={schema}
        formData={formData}
        validator={validator}
        tagName="div"
        disabled={!onChange}
        onChange={({ formData }) => onChange?.(JSON.stringify(formData))}
      >
        <></>
      </Form>
    </div>
  )
}
