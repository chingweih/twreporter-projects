import { FieldPrimitive } from '@keystar/ui/field'
import { VStack } from '@keystar/ui/layout'
import { css, tokenSchema } from '@keystar/ui/style'
import { TextArea } from '@keystar/ui/text-field'
import type { controller } from '@keystone-6/core/fields/types/json/views'
import type { FieldProps } from '@keystone-6/core/types'
import Form from '@rjsf/core'
import validator from '@rjsf/validator-ajv8'
import Papa from 'papaparse'
import { useMemo, useRef } from 'react'
import { graphSourcesValueSchema } from '../../lib/contracts/graph'
import { extractUiSchema } from '../../lib/graph-config'
import { decodeJson, jsonObjectSchema } from '../../lib/json'
import { ColorPicker } from './components/color-picker'
import {
  graphConfigFields,
  graphConfigTemplates,
} from './components/graph-config-templates'
import { JsonDisclosure } from './components/json-disclosure'
import { useGraphicSync } from './use-graphic-sync'

const hiddenLabel = {
  position: 'absolute',
  clipPath: 'inset(50%)',
  width: 1,
  height: 1,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
} as const

const formStyles = css({
  display: 'grid',
  gap: tokenSchema.size.space.large,
  '& fieldset': {
    border: 0,
    display: 'grid',
    gap: tokenSchema.size.space.medium,
    margin: 0,
    minInlineSize: 0,
    padding: 0,
  },
  '&, & .config-array-body, & .col-xs-9': {
    '& > .form-group > fieldset > legend:not(.config-list-header)': {
      display: 'none',
    },
  },
  '& fieldset.config-groups': {
    gap: 0,
    borderBottom: `1px solid ${tokenSchema.color.border.muted}`,
  },
  '& .config-group': {
    minWidth: 0,
    borderTop: `1px solid ${tokenSchema.color.border.muted}`,
    '& > summary': {
      alignItems: 'center',
      color: tokenSchema.color.foreground.neutral,
      cursor: 'pointer',
      display: 'flex',
      fontSize: 14,
      fontWeight: tokenSchema.typography.fontWeight.medium,
      justifyContent: 'space-between',
      lineHeight: 1.5,
      listStyle: 'none',
      paddingBlock: 10,
      '&::-webkit-details-marker': { display: 'none' },
      '&:hover': { color: tokenSchema.color.foreground.neutralEmphasis },
      '&:focus-visible': {
        outline: `2px solid ${tokenSchema.color.alias.focusRing}`,
      },
      '& > svg': { height: 16, width: 16, transform: 'rotate(-90deg)' },
    },
    '&[open] > summary > svg': { transform: 'none' },
  },
  '& .config-fields': {
    display: 'grid',
    gap: 12,
    paddingBottom: 16,
  },
  '& .config-row, & .config-pair > fieldset': {
    display: 'grid',
    alignItems: 'start',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: 10,
    '& > :only-child': { gridColumn: '1 / -1' },
    '& > .rjsf-field-boolean': { alignSelf: 'center' },
  },
  '& .array-item-list .config-pair > fieldset:has(.config-color)': {
    gridTemplateColumns: 'minmax(0, 1fr) minmax(102px, 1fr)',
    gap: 6,
    '& input[type=text]': { paddingInline: 6 },
  },
  '& .config-pair > fieldset > legend': { gridColumn: '1 / -1' },
  '& .config-array-body': {
    '& > .form-group > .control-label': { display: 'none' },
    '& .panel-body, & > .form-group > fieldset': { display: 'grid', gap: 10 },
    '& .config-list-header': {
      color: tokenSchema.color.foreground.neutralEmphasis,
    },
    '& .array-item-list': { gap: 4 },
    '& legend:not(.config-list-header)': {
      width: '100%',
      justifyContent: 'space-between',
    },
    '& .rjsf-add-optional-data, & .rjsf-remove-optional-data': {
      width: 24,
      height: 24,
    },
  },
  '& .col-xs-9 > .form-group > .control-label': hiddenLabel,
  '& .rjsf-array-item:not(:first-child) > .col-xs-9 > .config-pair .control-label':
    hiddenLabel,
  '& .required': {
    color: tokenSchema.color.foreground.accent,
    marginInlineStart: 3,
  },
  '& .form-group > .field-description': { order: 1 },
  '& textarea': {
    resize: 'vertical',
    fieldSizing: 'content',
    maxHeight: 280,
  },
  '& .field-radio-group': {
    backgroundColor: tokenSchema.color.scale.slate3,
    borderRadius: 5,
    display: 'flex',
    padding: 2,
    '& > *': { flex: 1 },
    '& label': {
      alignItems: 'center',
      borderRadius: 4,
      color: tokenSchema.color.foreground.neutralSecondary,
      cursor: 'pointer',
      display: 'flex',
      fontSize: 12,
      justifyContent: 'center',
      minHeight: 26,
      position: 'relative',
      '&:hover': { color: tokenSchema.color.foreground.neutral },
      '&:has(:checked)': {
        backgroundColor: tokenSchema.color.background.canvas,
        color: tokenSchema.color.foreground.neutralEmphasis,
        boxShadow: '0 1px 3px rgba(0,0,0,0.14)',
      },
      '&:has(:focus-visible)': {
        outline: `2px solid ${tokenSchema.color.alias.focusRing}`,
      },
      '&:has(:disabled)': { cursor: 'default', opacity: 0.65 },
    },
    '& input': {
      position: 'absolute',
      inset: 0,
      opacity: 0,
      cursor: 'inherit',
      margin: 0,
      minHeight: 0,
      height: '100%',
    },
  },
  '& .array-item-list:empty, & .hidden': { display: 'none' },
  '& .rjsf-array-item': { gap: 6 },
  '& .rjsf-array-item:has(.config-pair) .array-item-toolbox': {
    alignSelf: 'end',
  },
  '& .array-item-toolbox .btn-group': {
    gap: 0,
    marginTop: '0 !important',
  },
  '& .array-item-toolbox button': { width: 24, height: 30 },
  '& .btn-group button:not(:disabled):hover': {
    backgroundColor: tokenSchema.color.scale.slate3,
  },
  '& .rjsf-array-item-remove:not(:hover,:focus-visible)': {
    color: tokenSchema.color.foreground.neutralSecondary,
  },
  '& .form-group': {
    display: 'grid',
    minWidth: 0,
    gap: tokenSchema.size.space.small,
  },
  '& p': { margin: 0 },
  '& .array-item-list': {
    display: 'grid',
    gap: tokenSchema.size.space.small,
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
    marginBottom: 2,
  },
  '& legend, & label': {
    color: tokenSchema.color.foreground.neutralSecondary,
    fontSize: 12,
    lineHeight: 1.4,
    fontWeight: tokenSchema.typography.fontWeight.medium,
    padding: 0,
  },
  '& input, & select, & textarea': {
    minWidth: 0,
    backgroundColor: tokenSchema.color.scale.slate2,
    border: `${tokenSchema.size.border.regular} solid ${tokenSchema.color.border.muted}`,
    '&:hover': { borderColor: tokenSchema.color.alias.borderIdle },
    borderRadius: 4,
    boxSizing: 'border-box',
    color: tokenSchema.color.foreground.neutral,
    fontFamily: 'inherit',
    fontSize: 12,
    lineHeight: 1.5,
    minHeight: 30,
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
    borderRadius: 4,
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
  '& .config-list-header': {
    width: '100%',
    margin: 0,
    minHeight: 24,
    gap: 6,
  },
  '& .config-count': {
    fontSize: 11,
    fontVariantNumeric: 'tabular-nums',
    color: tokenSchema.color.foreground.neutralSecondary,
  },
  '& .rjsf-array-item-add, & .rjsf-object-property-expand': {
    marginLeft: 'auto',
    width: 24,
    height: 24,
    '&:hover:not(:disabled)': {
      backgroundColor: tokenSchema.color.scale.slate3,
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
    fontSize: 11,
    lineHeight: 1.4,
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
  '& .config-text-single-column, & .config-text-no-title': {
    alignContent: 'start',
    alignItems: 'center',
    columnGap: 7,
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    minWidth: 0,
    '& > label': {
      gridColumn: 1,
      gridRow: 1,
      lineHeight: 1.5,
      letterSpacing: '0.02em',
    },
    '& > input': {
      borderRadius: 2,
      gridColumn: 2,
      gridRow: 1,
      minHeight: 28,
    },
    '& > .field-description, & > .error-detail, & > .help-block': {
      gridColumn: '1 / -1',
    },
  },
  '& .config-text-no-title': {
    gridTemplateColumns: 'minmax(0, 1fr)',
    '& > input': { gridColumn: 1 },
    '& > label': hiddenLabel,
  },
})

export function Field(props: FieldProps<typeof controller>) {
  const { field, itemValue, onChange, value } = props
  useGraphicSync('config', { itemValue, onChange })
  const formRef = useRef<Form>(null)
  const sources = String(itemValue.sources ?? '')
  const columns = useMemo(() => {
    const [source] = decodeJson(sources, graphSourcesValueSchema, [])
    if (!source) return []
    return (
      Papa.parse(source.data, {
        header: true,
        preview: 1,
        skipEmptyLines: 'greedy',
      }).meta.fields ?? []
    )
  }, [sources])
  const schemaJson = String(itemValue.schema ?? '')
  const { schema, uiSchema } = useMemo(() => {
    const schema = decodeJson(schemaJson, jsonObjectSchema, {})
    const uiSchema = extractUiSchema(schema)
    uiSchema['ui:globalOptions'] = {
      enableOptionalDataFieldForType: ['object'],
    }
    return { schema, uiSchema }
  }, [schemaJson])
  const formData = decodeJson(value || '{}', jsonObjectSchema.nullable(), null)

  return (
    <FieldPrimitive
      label={field.label}
      description={field.description ?? undefined}
    >
      <VStack gap="medium">
        {formData && (
          <Form
            ref={formRef}
            className={formStyles}
            formData={formData}
            formContext={{ columns, config: formData }}
            readonly={!onChange}
            schema={schema}
            experimental_defaultFormStateBehavior={{
              emptyObjectFields: 'populateRequiredDefaults',
            }}
            uiSchema={uiSchema}
            showErrorList={false}
            tagName="div"
            fields={graphConfigFields}
            templates={graphConfigTemplates}
            widgets={{ color: ColorPicker }}
            validator={validator}
            onChange={({ formData: next }) => {
              // Ignore RJSF defaults emitted during mount.
              if (
                formRef.current &&
                JSON.stringify(next) !== JSON.stringify(formData)
              ) {
                onChange?.(JSON.stringify(next, null, 2))
              }
            }}
          />
        )}
        <JsonDisclosure label="原始 JSON">
          <TextArea
            aria-label="原始 JSON"
            errorMessage={
              props.forceValidation || formData === null
                ? 'Invalid JSON'
                : undefined
            }
            isReadOnly={!onChange}
            minHeight="scale.2400"
            value={
              formData && !value.includes('\n')
                ? JSON.stringify(formData, null, 2)
                : value
            }
            onChange={onChange}
          />
        </JsonDisclosure>
      </VStack>
    </FieldPrimitive>
  )
}
