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
  getUiOptions,
  type IconButtonProps,
} from '@rjsf/utils'

const { ArrayFieldItemTemplate: DefaultArrayFieldItemTemplate } =
  getDefaultRegistry().templates
const { StringField: DefaultStringField } = getDefaultRegistry().fields
if (!DefaultStringField) throw new Error('RJSF StringField is unavailable')

export const graphConfigFields = {
  StringField: (props) => (
    <DefaultStringField
      {...props}
      required={
        props.required &&
        ((props.schema.minLength ?? 0) > 0 || Boolean(props.schema.enum))
      }
    />
  ),
} satisfies NonNullable<FormProps['fields']>

const arrayItemStyles = css({
  minWidth: 0,
  '& > summary': {
    alignItems: 'center',
    backgroundColor: tokenSchema.color.scale.slate3,
    color: tokenSchema.color.foreground.neutral,
    cursor: 'pointer',
    display: 'flex',
    fontSize: 14,
    fontWeight: tokenSchema.typography.fontWeight.medium,
    gap: 10,
    justifyContent: 'space-between',
    lineHeight: 1.5,
    listStyle: 'none',
    padding: '6px 10px',
    '&::-webkit-details-marker': { display: 'none' },
    '&:focus-visible': {
      outline: `${tokenSchema.size.alias.focusRing} solid ${tokenSchema.color.alias.focusRing}`,
      outlineOffset: tokenSchema.size.alias.focusRingGap,
    },
    '& > svg': { flexShrink: 0, height: 16, width: 16 },
  },
  '&[open] > summary > svg': { transform: 'rotate(180deg)' },
  '& .config-item-title': {
    maxWidth: '100%',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    display: 'flex',
    flex: 1,
    minWidth: 0,
    '& > span': { overflow: 'hidden', flex: '0 1 auto' },
    '& > span:nth-child(1)': { flexShrink: 1, textOverflow: 'ellipsis' },
    '& > span:nth-child(2)': { minWidth: 'fit-content', flex: 1 },
  },
  '& .config-array-body': {
    display: 'grid',
    gap: tokenSchema.size.space.medium,
    padding: '10px',
    '& > .btn-group': { justifyContent: 'flex-end' },
  },
})

function ArrayFieldItemTemplate(props: ArrayFieldItemTemplateProps) {
  if (getUiOptions(props.parentUiSchema).collapsible !== true) {
    return <DefaultArrayFieldItemTemplate {...props} />
  }
  const { ArrayFieldItemButtonsTemplate } = props.registry.templates
  const title = `${props.schema.title ?? '項目'}-${getUiOptions(props.uiSchema).title || props.index + 1}`
  const midpoint = Math.max(0, title.length - 12)
  return (
    <details className={`${props.className} ${arrayItemStyles}`}>
      <summary aria-label={title} title={title}>
        <span className="config-item-title" aria-hidden="true">
          <span>{title.slice(0, midpoint)}</span>
          <span>{title.slice(midpoint)}</span>
        </span>
        <Icon src={chevronDownIcon} />
      </summary>
      <div className="config-array-body">
        {props.children}
        {props.hasToolbar && (
          <div className="btn-group">
            <ArrayFieldItemButtonsTemplate {...props.buttonsProps} />
          </div>
        )}
      </div>
    </details>
  )
}

function FormIconButton({
  src,
  label,
  icon,
  iconType,
  registry,
  uiSchema,
  ...props
}: IconButtonProps & { src: typeof plusIcon; label: string }) {
  return (
    <button {...props} aria-label={label} type="button">
      <Icon src={src} />
    </button>
  )
}

export const graphConfigTemplates = {
  ArrayFieldItemTemplate,
  TitleFieldTemplate: ({ id, title, required, optionalDataControl }) => (
    <legend id={id}>
      <span>
        {title}
        {required && <span className="required">*</span>}
      </span>
      {optionalDataControl}
    </legend>
  ),
  OptionalDataControlsTemplate: ({ id, label, onAddClick, onRemoveClick }) => {
    if (!onAddClick && !onRemoveClick) return <em id={id}>{label}</em>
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
        {...props}
        className={`config-add-button ${props.className ?? ''}`}
        aria-label="新增項目"
        type="button"
      >
        <Icon src={plusIcon} />
        <span>新增</span>
      </button>
    ),
    CopyButton: (props) => (
      <FormIconButton {...props} src={copyIcon} label="複製" />
    ),
    MoveDownButton: (props) => (
      <FormIconButton {...props} src={chevronDownIcon} label="下移" />
    ),
    MoveUpButton: (props) => (
      <FormIconButton {...props} src={chevronUpIcon} label="上移" />
    ),
    RemoveButton: (props) => (
      <FormIconButton {...props} src={trash2Icon} label="移除" />
    ),
    ClearButton: (props) => (
      <FormIconButton {...props} src={eraserIcon} label="清除" />
    ),
    SubmitButton: () => <></>,
  },
} satisfies NonNullable<FormProps['templates']>
