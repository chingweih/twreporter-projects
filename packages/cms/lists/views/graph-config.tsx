import Form from '@rjsf/core'
import type { RJSFSchema } from '@rjsf/utils'
import validator from '@rjsf/validator-ajv8'
import type { FieldProps } from '@keystone-6/core/types'
import type { controller } from '@keystone-6/core/fields/types/json/views'
import { Icon } from '@keystar/ui/icon'
import { chevronDownIcon } from '@keystar/ui/icon/icons/chevronDownIcon'
import { chevronUpIcon } from '@keystar/ui/icon/icons/chevronUpIcon'
import { copyIcon } from '@keystar/ui/icon/icons/copyIcon'
import { eraserIcon } from '@keystar/ui/icon/icons/eraserIcon'
import { plusIcon } from '@keystar/ui/icon/icons/plusIcon'
import { trash2Icon } from '@keystar/ui/icon/icons/trash2Icon'
import { VStack } from '@keystar/ui/layout'
import { css, tokenSchema } from '@keystar/ui/style'
import { Text } from '@keystar/ui/typography'
import React from 'react'
import { parse } from '../../lib/parser'

export function Field({ field, itemValue, onChange, value }: FieldProps<typeof controller>) {
  const schema = parse(itemValue.schema, JSON.parse, {}) as RJSFSchema
  const formData = parse(value, JSON.parse, {})

  return (
    <VStack gap="regular">
      <Text weight="medium">{field.label}</Text>
      <Form
        className={css({
          display: 'grid',
          gap: tokenSchema.size.space.xlarge,
          marginTop: tokenSchema.size.space.regular,
          '& fieldset': { border: 0, display: 'grid', gap: tokenSchema.size.space.large, margin: 0, padding: 0 },
          '& .form-group': { display: 'grid', gap: tokenSchema.size.space.regular, marginBottom: tokenSchema.size.space.large },
          '& .array-item-list': { display: 'grid', gap: tokenSchema.size.space.medium },
          '& .array-item': { marginBottom: tokenSchema.size.space.medium },
          '& .row': { alignItems: 'center', display: 'flex', gap: tokenSchema.size.space.regular },
          '& p': { margin: 0 },
          '& label': {
            color: tokenSchema.color.foreground.neutral,
            fontSize: tokenSchema.typography.text.small.size,
            fontWeight: tokenSchema.typography.fontWeight.medium,
          },
          '& input, & select, & textarea': {
            backgroundColor: tokenSchema.color.background.canvas,
            border: `${tokenSchema.size.border.regular} solid ${tokenSchema.color.alias.borderIdle}`,
            borderRadius: tokenSchema.size.radius.regular,
            boxSizing: 'border-box',
            color: tokenSchema.color.foreground.neutral,
            font: 'inherit',
            minHeight: tokenSchema.size.element.regular,
            padding: tokenSchema.size.space.regular,
            width: '100%',
            '&:focus': {
              borderColor: tokenSchema.color.alias.borderFocused,
              outline: `${tokenSchema.size.alias.focusRing} solid ${tokenSchema.color.alias.focusRing}`,
              outlineOffset: tokenSchema.size.alias.focusRingGap,
            },
            '&:disabled': { backgroundColor: tokenSchema.color.alias.backgroundDisabled },
          },
          '& input[type="checkbox"]': { minHeight: 0, width: 'auto' },
          '& button': {
            alignItems: 'center',
            backgroundColor: tokenSchema.color.scale.slate4,
            border: 0,
            borderRadius: tokenSchema.size.radius.full,
            color: tokenSchema.color.foreground.neutralEmphasis,
            cursor: 'pointer',
            display: 'inline-flex',
            font: 'inherit',
            fontWeight: tokenSchema.typography.fontWeight.medium,
            justifyContent: 'center',
            minHeight: tokenSchema.size.element.regular,
            minWidth: tokenSchema.size.element.regular,
            paddingInline: tokenSchema.size.space.medium,
            '&:hover': { backgroundColor: tokenSchema.color.scale.slate5 },
            '&:focus-visible': { outline: `${tokenSchema.size.alias.focusRing} solid ${tokenSchema.color.alias.focusRing}` },
            '&:disabled': { backgroundColor: tokenSchema.color.alias.backgroundDisabled, cursor: 'default' },
          },
          '& button svg': { height: tokenSchema.size.icon.regular, width: tokenSchema.size.icon.regular },
          '& .btn-danger, & button.array-item-remove, & .array-item-remove button': {
            backgroundColor: tokenSchema.color.background.critical,
            color: tokenSchema.color.foreground.critical,
          },
          '& .field-description, & .help-block': {
            color: tokenSchema.color.foreground.neutralSecondary,
            fontSize: tokenSchema.typography.text.small.size,
          },
          '& .text-danger, & .error-detail': { color: tokenSchema.color.foreground.critical },
        })}
        schema={schema}
        formData={formData}
        validator={validator}
        templates={{
          ButtonTemplates: {
            AddButton: ({ icon, iconType, registry, uiSchema, ...props }) => <button {...props} type="button"><Icon src={plusIcon} /></button>,
            CopyButton: ({ icon, iconType, registry, uiSchema, ...props }) => <button {...props} type="button"><Icon src={copyIcon} /></button>,
            MoveDownButton: ({ icon, iconType, registry, uiSchema, ...props }) => <button {...props} type="button"><Icon src={chevronDownIcon} /></button>,
            MoveUpButton: ({ icon, iconType, registry, uiSchema, ...props }) => <button {...props} type="button"><Icon src={chevronUpIcon} /></button>,
            RemoveButton: ({ icon, iconType, registry, uiSchema, ...props }) => <button {...props} type="button"><Icon src={trash2Icon} /></button>,
            ClearButton: ({ icon, iconType, registry, uiSchema, ...props }) => <button {...props} type="button"><Icon src={eraserIcon} /></button>,
          },
        }}
        tagName="div"
        disabled={!onChange}
        onChange={({ formData }) => onChange?.(JSON.stringify(formData))}
      >
        <></>
      </Form>
    </VStack>
  )
}
