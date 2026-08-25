import { FieldPrimitive } from '@keystar/ui/field'
import { Icon } from '@keystar/ui/icon'
import { chevronDownIcon } from '@keystar/ui/icon/icons/chevronDownIcon'
import { chevronUpIcon } from '@keystar/ui/icon/icons/chevronUpIcon'
import { copyIcon } from '@keystar/ui/icon/icons/copyIcon'
import { eraserIcon } from '@keystar/ui/icon/icons/eraserIcon'
import { plusIcon } from '@keystar/ui/icon/icons/plusIcon'
import { trash2Icon } from '@keystar/ui/icon/icons/trash2Icon'
import { css, tokenSchema } from '@keystar/ui/style'
import type { controller } from '@keystone-6/core/fields/types/json/views'
import type { FieldProps } from '@keystone-6/core/types'
import Form from '@rjsf/core'
import type { IconButtonProps } from '@rjsf/utils'
import validator from '@rjsf/validator-ajv8'
import { useSetAtom } from 'jotai'
import { useEffect } from 'react'
import { z } from 'zod'
import { decodeJson, jsonObjectSchema } from '../../lib/json'
import { configWriterAtom } from './graph-preview-bridge'

const iconButton = (src: typeof plusIcon) =>
  function FormIconButton({
    icon,
    iconType,
    registry,
    uiSchema,
    ...props
  }: IconButtonProps) {
    return (
      <button {...props} type="button">
        <Icon src={src} />
      </button>
    )
  }

const formStyles = css({
  display: 'grid',
  gap: tokenSchema.size.space.xlarge,
  '& fieldset': {
    border: 0,
    display: 'grid',
    gap: tokenSchema.size.space.large,
    margin: 0,
    minInlineSize: 0,
    padding: 0,
  },
  '& .form-group': { display: 'grid', gap: tokenSchema.size.space.regular },
  '& p': { margin: 0 },
  '& .array-item-list': {
    display: 'grid',
    gap: tokenSchema.size.space.medium,
  },
  '& .row:not(.array-item-list)': {
    alignItems: 'center',
    display: 'flex',
    gap: tokenSchema.size.space.regular,
  },
  '& .col-xs-9, & .col-xs-12': { flex: 1, minWidth: 0 },
  '& .btn-group': { display: 'flex', gap: tokenSchema.size.space.small },
  '& legend, & label': {
    color: tokenSchema.color.foreground.neutral,
    fontSize: tokenSchema.typography.text.small.size,
    fontWeight: tokenSchema.typography.fontWeight.medium,
    padding: 0,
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
    '&:disabled, &:read-only': {
      backgroundColor: tokenSchema.color.alias.backgroundDisabled,
    },
  },
  '& input[type="checkbox"]': {
    accentColor: tokenSchema.color.background.accentEmphasis,
    minHeight: 0,
    width: 'auto',
  },
  '& .checkbox label': {
    alignItems: 'center',
    display: 'flex',
    fontWeight: tokenSchema.typography.fontWeight.regular,
    gap: tokenSchema.size.space.small,
  },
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
    '&:focus-visible': {
      outline: `${tokenSchema.size.alias.focusRing} solid ${tokenSchema.color.alias.focusRing}`,
    },
    '&:disabled': {
      backgroundColor: tokenSchema.color.alias.backgroundDisabled,
      cursor: 'default',
    },
  },
  '& button svg': {
    height: tokenSchema.size.icon.regular,
    width: tokenSchema.size.icon.regular,
  },
  '& .rjsf-array-item-remove, & .rjsf-object-property-remove': {
    backgroundColor: tokenSchema.color.background.critical,
    color: tokenSchema.color.foreground.critical,
  },
  '& .field-description, & .help-block': {
    color: tokenSchema.color.foreground.neutralSecondary,
    fontSize: tokenSchema.typography.text.small.size,
  },
  '& .text-danger, & .error-detail': {
    color: tokenSchema.color.foreground.critical,
    listStyle: 'none',
    padding: 0,
  },
})

export function Field({
  field,
  itemValue,
  onChange,
  value,
}: FieldProps<typeof controller>) {
  const setConfigWriter = useSetAtom(configWriterAtom)
  const graphId = z.string().catch('').parse(itemValue.id)
  const schema = decodeJson(
    String(itemValue.schema ?? ''),
    jsonObjectSchema,
    {},
  )
  const formData = decodeJson(value, jsonObjectSchema, {})

  useEffect(() => {
    if (!graphId || !onChange) return
    const writer = { graphId, onChange }
    setConfigWriter(writer)
    return () =>
      setConfigWriter((current) => (current === writer ? null : current))
  }, [graphId, onChange, setConfigWriter])

  return (
    <FieldPrimitive
      label={field.label}
      description={field.description ?? undefined}
    >
      <Form
        className={formStyles}
        formData={formData}
        readonly={!onChange}
        schema={schema}
        showErrorList={false}
        tagName="div"
        templates={{
          ButtonTemplates: {
            AddButton: iconButton(plusIcon),
            CopyButton: iconButton(copyIcon),
            MoveDownButton: iconButton(chevronDownIcon),
            MoveUpButton: iconButton(chevronUpIcon),
            RemoveButton: iconButton(trash2Icon),
            ClearButton: iconButton(eraserIcon),
            SubmitButton: () => <></>
          },
        }}
        validator={validator}
        onChange={({ formData }) => onChange?.(JSON.stringify(formData))}
      />
    </FieldPrimitive>
  )
}
