import { FieldPrimitive } from '@keystar/ui/field'
import { ScrollView } from '@keystar/ui/layout'
import { css, tokenSchema } from '@keystar/ui/style'
import {
  type controller,
  Field as JsonField,
} from '@keystone-6/core/fields/types/json/views'
import type { FieldProps } from '@keystone-6/core/types'
import Form from '@rjsf/core'
import validator from '@rjsf/validator-ajv8'
import { extractUiSchema } from '../../lib/graph-config'
import { decodeJson, jsonObjectSchema } from '../../lib/json'
import { ColorPicker } from './components/color-picker'
import {
  graphConfigFields,
  graphConfigTemplates,
} from './components/graph-config-templates'
import { useGraphicSync } from './use-graphic-sync'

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
  '& legend': {
    display: 'flex',
    alignItems: 'center',
    gap: tokenSchema.size.space.small,
  },
  '& legend, & label': {
    color: tokenSchema.color.foreground.neutral,
    fontSize: tokenSchema.typography.text.small.size,
    fontWeight: tokenSchema.typography.fontWeight.medium,
    padding: 0,
  },
  '& input, & select, & textarea': {
    backgroundColor: tokenSchema.color.background.canvas,
    border: `${tokenSchema.size.border.regular} solid ${tokenSchema.color.alias.borderIdle}`,
    borderRadius: 2,
    boxSizing: 'border-box',
    color: tokenSchema.color.foreground.neutral,
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: 1.5,
    minHeight: 28,
    padding: '5px 10px',
    width: '100%',
    '&:focus': {
      borderColor: tokenSchema.color.alias.borderFocused,
      outline: `${tokenSchema.size.alias.focusRing} solid ${tokenSchema.color.alias.focusRing}`,
      outlineOffset: tokenSchema.size.alias.focusRingGap,
    },
    '&:disabled, &[readonly]': {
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
    background: 'transparent',
    border: 0,
    borderRadius: 0,
    color: tokenSchema.color.foreground.neutralEmphasis,
    cursor: 'pointer',
    display: 'inline-flex',
    font: 'inherit',
    fontWeight: tokenSchema.typography.fontWeight.medium,
    justifyContent: 'center',
    height: tokenSchema.size.element.regular,
    width: tokenSchema.size.element.regular,
    padding: 0,
    '&:focus-visible': {
      outline: `${tokenSchema.size.alias.focusRing} solid ${tokenSchema.color.alias.focusRing}`,
    },
    '&:disabled': {
      opacity: 0.4,
      cursor: 'default',
    },
  },
  '& button svg': {
    height: tokenSchema.size.icon.regular,
    width: tokenSchema.size.icon.regular,
  },
  '& .rjsf-array-item-remove, & .rjsf-object-property-remove, & .rjsf-remove-optional-data':
    {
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
  '& fieldset:has(> .config-text-two-column)': {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    columnGap: 10,
    '& > *': { gridColumn: '1 / -1', minWidth: 0 },
    '& > .config-text-two-column': { gridColumn: 'span 1' },
  },
  '& .config-text-two-column, & .config-text-single-column, & .config-text-no-title':
    {
      alignContent: 'start',
      alignItems: 'center',
      columnGap: 7,
      gridTemplateColumns: 'auto minmax(0, 1fr)',
      minWidth: 0,
      '& > label': {
        color: tokenSchema.color.foreground.neutralSecondary,
        fontSize: 12,
        gridColumn: 1,
        gridRow: 1,
        lineHeight: 1.5,
        letterSpacing: '0.02em',
      },
      '& > input': {
        borderRadius: 2,
        fontSize: 12,
        gridColumn: 2,
        gridRow: 1,
        lineHeight: 1.5,
        minHeight: 28,
        minWidth: 0,
        padding: '5px 10px',
      },
      '& > .field-description, & > .error-detail, & > .help-block': {
        gridColumn: '1 / -1',
      },
    },
  '& .config-text-no-title': {
    gridTemplateColumns: 'minmax(0, 1fr)',
    '& > input': { gridColumn: 1 },
    '& > label': {
      clipPath: 'inset(50%)',
      height: 1,
      overflow: 'hidden',
      position: 'absolute',
      whiteSpace: 'nowrap',
      width: 1,
    },
  },
})

export function Field(props: FieldProps<typeof controller>) {
  const { field, itemValue, onChange, value } = props
  useGraphicSync('config', { itemValue, onChange })
  const schema = decodeJson(
    String(itemValue.schema ?? ''),
    jsonObjectSchema,
    {},
  )
  const formData = decodeJson(value || '{}', jsonObjectSchema.nullable(), null)

  return (
    <FieldPrimitive
      label={field.label}
      description={field.description ?? undefined}
    >
      <ScrollView
        UNSAFE_style={{
          maxHeight: `calc(100vh - ${64 + 24 + 54 + 24 + 64 + 30}px)`,
        }}
      >
        <details
          className={css({
            marginBottom: tokenSchema.size.space.large,
            '& summary': {
              cursor: 'pointer',
              fontSize: 12,
              marginBottom: tokenSchema.size.space.regular,
            },
            '& textarea': {
              borderRadius: 2,
              fontSize: 12,
              minHeight: 240,
              padding: '5px 10px',
            },
          })}
        >
          <summary>編輯 config.json</summary>
          <JsonField
            {...props}
            autoFocus={false}
            forceValidation={props.forceValidation || formData === null}
          />
        </details>
        {formData && (
          <Form
            className={formStyles}
            formData={formData}
            readonly={!onChange}
            schema={schema}
            experimental_defaultFormStateBehavior={{
              emptyObjectFields: 'populateRequiredDefaults',
            }}
            uiSchema={{
              ...extractUiSchema(schema),
              'ui:globalOptions': {
                enableOptionalDataFieldForType: ['object'],
              },
            }}
            showErrorList={false}
            tagName="div"
            fields={graphConfigFields}
            templates={graphConfigTemplates}
            widgets={{ color: ColorPicker }}
            validator={validator}
            onChange={({ formData }) => onChange?.(JSON.stringify(formData))}
          />
        )}
      </ScrollView>
    </FieldPrimitive>
  )
}
