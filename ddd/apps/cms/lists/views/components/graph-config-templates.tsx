import { Icon } from '@keystar/ui/icon'
import { chevronDownIcon } from '@keystar/ui/icon/icons/chevronDownIcon'
import { chevronUpIcon } from '@keystar/ui/icon/icons/chevronUpIcon'
import { copyIcon } from '@keystar/ui/icon/icons/copyIcon'
import { eraserIcon } from '@keystar/ui/icon/icons/eraserIcon'
import { plusIcon } from '@keystar/ui/icon/icons/plusIcon'
import { trash2Icon } from '@keystar/ui/icon/icons/trash2Icon'
import { css, tokenSchema } from '@keystar/ui/style'
import { type FormProps, getDefaultRegistry } from '@rjsf/core'
import {
  type ArrayFieldItemTemplateProps,
  type ArrayFieldTemplateProps,
  buttonId,
  getUiOptions,
  type IconButtonProps,
  isObject,
  type ObjectFieldTemplateProps,
  titleId,
} from '@rjsf/utils'
import { z } from 'zod'
import { csvExamples } from '../../../lib/graph-config'
import type { jsonObjectSchema } from '../../../lib/json'

const {
  fields: { StringField, BooleanField },
  templates,
} = getDefaultRegistry()
if (!StringField || !BooleanField) throw new Error('RJSF field is unavailable')

const optionSource = z.object({ field: z.string(), valueKey: z.string() })

function referenceValues(
  rows: z.infer<typeof jsonObjectSchema>[string] | undefined,
  key: string,
) {
  const choices = new Set<string>()
  if (!Array.isArray(rows)) return choices
  for (const row of rows) {
    if (!row || typeof row !== 'object' || Array.isArray(row)) continue
    const value = row[key]
    if (typeof value === 'string' && value.trim()) choices.add(value)
  }
  return choices
}

export const graphConfigFields = {
  BooleanField: (props) => (
    <BooleanField
      {...props}
      formData={props.formData ?? props.schema.default}
    />
  ),
  StringField: (props) => {
    const { formData, registry, schema, uiSchema } = props
    const { config } = registry.formContext
    const options = getUiOptions(uiSchema)
    const { widget, optionsFrom } = options
    const source = optionsFrom ? optionSource.safeParse(optionsFrom) : null
    if (source?.success) {
      const { field, valueKey } = source.data
      const choices = referenceValues(config[field], valueKey)
      const missing = formData && !choices.has(formData)
      if (missing) choices.add(formData)
      return (
        <StringField
          {...props}
          schema={{ ...schema, enum: [...choices] }}
          uiSchema={{
            ...uiSchema,
            'ui:emptyValue': undefined,
            'ui:enumNames': missing
              ? { [formData]: `${formData}（找不到）` }
              : undefined,
          }}
        />
      )
    }
    const examples = csvExamples(registry, options)
    return (
      <StringField
        {...props}
        formData={widget === 'radio' ? (formData ?? schema.default) : formData}
        schema={examples?.length ? { ...schema, examples } : schema}
        required={
          props.required &&
          ((schema.minLength ?? 0) > 0 || Boolean(schema.enum))
        }
      />
    )
  },
} satisfies NonNullable<FormProps['fields']>

const groupsSchema = z.array(
  z.object({
    title: z.string(),
    rows: z.array(z.union([z.string(), z.tuple([z.string(), z.string()])])),
  }),
)
const conditionSchema = z.tuple(
  [z.string()],
  z.union([z.string(), z.boolean()]),
)

function ObjectFieldTemplate(props: ObjectFieldTemplateProps) {
  const { uiSchema, properties, fieldPathId } = props
  const formData: z.infer<typeof jsonObjectSchema> | undefined = props.formData
  const groups = groupsSchema.safeParse(getUiOptions(uiSchema).groups)
  const visibleFields = properties.filter(({ name }) => {
    const condition = getUiOptions(uiSchema?.[name]).when
    if (!condition) return true
    const when = conditionSchema.safeParse(condition)
    if (!when.success) return true
    const [key, ...matches] = when.data
    const dependency = props.schema.properties?.[key]
    const current =
      formData?.[key] ?? (isObject(dependency) ? dependency.default : undefined)
    return matches.length
      ? matches.some((value) => value === current)
      : Boolean(current)
  })
  if (!groups.success || !groups.data.length)
    return (
      <templates.ObjectFieldTemplate {...props} properties={visibleFields} />
    )
  const fields = new Map(
    visibleFields.map(({ name, content }) => [name, content]),
  )
  const sections = groups.data.map(({ title, rows }, index) => {
    const controls = rows.flatMap((row) => {
      const names = Array.isArray(row) ? row : [row]
      const items = names.flatMap((name) => {
        const field = fields.get(name)
        if (!field) return []
        fields.delete(name)
        return [field]
      })
      if (!items.length) return []
      return (
        <div className="config-row" key={names.join(' ')}>
          {items}
        </div>
      )
    })
    if (!controls.length) return null
    return (
      <details className="config-group" key={title} open={index === 0}>
        <summary>
          <span>{title}</span>
          <Icon src={chevronDownIcon} />
        </summary>
        <div className="config-fields">{controls}</div>
      </details>
    )
  })
  return (
    <fieldset className="config-groups" id={fieldPathId.$id}>
      {sections}
      {Array.from(fields.values())}
    </fieldset>
  )
}

function ArrayFieldTemplate(props: ArrayFieldTemplateProps) {
  const {
    className,
    fieldPathId,
    items,
    schema,
    uiSchema,
    registry,
    disabled,
    readonly,
  } = props
  const {
    ArrayFieldDescriptionTemplate,
    ButtonTemplates: { AddButton },
  } = registry.templates
  const options = getUiOptions(uiSchema)
  const title = options.title || props.title
  const label = `新增${title || '項目'}`
  return (
    <fieldset className={className} id={fieldPathId.$id}>
      <legend className="config-list-header" id={titleId(fieldPathId)}>
        <span>
          {title}
          {props.required && schema.default === undefined && (
            <span className="required">*</span>
          )}
        </span>
        <span className="config-count">{items.length}</span>
        {props.optionalDataControl}
        {props.canAdd && (
          <AddButton
            id={buttonId(fieldPathId, 'add')}
            className="rjsf-array-item-add"
            title={label}
            aria-label={label}
            onClick={props.onAddClick}
            disabled={disabled || readonly}
            uiSchema={uiSchema}
            registry={registry}
          />
        )}
      </legend>
      <ArrayFieldDescriptionTemplate
        fieldPathId={fieldPathId}
        description={options.description ?? schema.description}
        schema={schema}
        uiSchema={uiSchema}
        registry={registry}
      />
      <div className="row array-item-list">{items}</div>
    </fieldset>
  )
}

const arrayItemStyles = css({
  minWidth: 0,
  position: 'relative',
  '& > details > summary': {
    alignItems: 'center',
    backgroundColor: tokenSchema.color.scale.slate3,
    color: tokenSchema.color.foreground.neutral,
    cursor: 'pointer',
    display: 'flex',
    fontSize: 13,
    fontWeight: tokenSchema.typography.fontWeight.medium,
    gap: 6,
    minHeight: 32,
    listStyle: 'none',
    paddingInline: '4px 8px',
    '&::-webkit-details-marker': { display: 'none' },
    '&:focus-visible': {
      outline: `2px solid ${tokenSchema.color.alias.focusRing}`,
    },
    '& > svg': {
      flexShrink: 0,
      height: 14,
      width: 14,
      transform: 'rotate(-90deg)',
    },
  },
  '& > details[open] > summary > svg': { transform: 'none' },
  '&:has(> .btn-group) > details > summary': { paddingRight: 80 },
  '& > .btn-group': {
    position: 'absolute',
    top: 2,
    right: 2,
    gap: 0,
  },
  '& > .btn-group button': { width: 24, height: 28 },
  '& .config-item-title': {
    display: '-webkit-box',
    WebkitBoxOrient: 'vertical',
    WebkitLineClamp: 2,
    overflow: 'hidden',
    overflowWrap: 'anywhere',
    lineHeight: 1.5,
    marginBlock: 5,
  },
  '& .config-array-body': {
    borderLeft: `1px solid ${tokenSchema.color.border.muted}`,
    padding: '8px 0 8px 8px',
  },
  '& .config-array-body summary': {
    backgroundColor: tokenSchema.color.scale.slate2,
  },
})

function ArrayFieldItemTemplate(props: ArrayFieldItemTemplateProps) {
  const { collapsible, titleKey } = getUiOptions(props.parentUiSchema)
  if (collapsible !== true) {
    return <templates.ArrayFieldItemTemplate {...props} />
  }
  const { ArrayFieldItemButtonsTemplate } = props.registry.templates
  const title =
    getUiOptions(props.uiSchema).title || props.schema.title || '項目'
  const url = titleKey ? URL.parse(title) : null
  const label = (url?.hostname && url.pathname.split('/').pop()) || title
  return (
    <div className={`${props.className} ${arrayItemStyles}`}>
      <details>
        <summary title={title}>
          <Icon src={chevronDownIcon} />
          <span className="config-count">{props.index + 1}</span>
          <span className="config-item-title">{label}</span>
        </summary>
        <div className="config-array-body">{props.children}</div>
      </details>
      {props.hasToolbar && (
        <div className="btn-group">
          <ArrayFieldItemButtonsTemplate {...props.buttonsProps} />
        </div>
      )}
    </div>
  )
}

const iconButton = (src: typeof plusIcon, label: string) =>
  function FormIconButton({
    icon,
    iconType,
    registry,
    uiSchema,
    ...props
  }: IconButtonProps) {
    return (
      <button {...props} aria-label={label} title={label} type="button">
        <Icon src={src} />
      </button>
    )
  }

export const graphConfigTemplates = {
  ObjectFieldTemplate,
  ArrayFieldTemplate,
  ArrayFieldItemTemplate,
  FieldTemplate: (props) => (
    <templates.FieldTemplate
      {...props}
      required={props.required && props.schema.default === undefined}
    />
  ),
  TitleFieldTemplate: ({
    id,
    title,
    schema,
    required,
    optionalDataControl,
  }) => (
    <legend id={id}>
      <span>
        {title}
        {required && schema.default === undefined && (
          <span className="required">*</span>
        )}
      </span>
      {optionalDataControl}
    </legend>
  ),
  OptionalDataControlsTemplate: ({ id, schema, onAddClick, onRemoveClick }) => {
    if (!onAddClick && !onRemoveClick) return <em id={id}>未設定</em>
    const label = `${onAddClick ? '新增' : '移除'}${schema.title ?? '設定'}`
    return (
      <button
        id={id}
        type="button"
        aria-label={label}
        title={label}
        className={
          onAddClick ? 'rjsf-add-optional-data' : 'rjsf-remove-optional-data'
        }
        onClick={onAddClick ?? onRemoveClick}
      >
        <Icon src={onAddClick ? plusIcon : trash2Icon} />
      </button>
    )
  },
  ButtonTemplates: {
    AddButton: ({ icon, iconType, registry, uiSchema, ...props }) => (
      <button
        aria-label="新增項目"
        {...props}
        type="button"
        onClick={(event) => {
          const list = event.currentTarget
            .closest('fieldset')
            ?.querySelector(':scope > .array-item-list')
          props.onClick?.(event)
          requestAnimationFrame(() => {
            const item = list?.lastElementChild
            const details =
              item?.querySelector<HTMLDetailsElement>(':scope > details')
            if (details) details.open = true
            item
              ?.querySelector<HTMLElement>(
                'input:not([type="hidden"]), textarea, select',
              )
              ?.focus()
          })
        }}
      >
        <Icon src={plusIcon} />
      </button>
    ),
    CopyButton: iconButton(copyIcon, '複製'),
    MoveDownButton: iconButton(chevronDownIcon, '下移'),
    MoveUpButton: iconButton(chevronUpIcon, '上移'),
    RemoveButton: iconButton(trash2Icon, '移除'),
    ClearButton: iconButton(eraserIcon, '清除'),
    SubmitButton: () => <></>,
  },
} satisfies NonNullable<FormProps['templates']>
