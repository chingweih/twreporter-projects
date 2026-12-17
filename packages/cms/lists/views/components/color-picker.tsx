import { ActionButton } from '@keystar/ui/button'
import { Dialog, DialogTrigger } from '@keystar/ui/dialog'
import { Content } from '@keystar/ui/slots'
import { css, tokenSchema } from '@keystar/ui/style'
import { Item, TabList, TabPanels, Tabs } from '@keystar/ui/tabs'
import { Heading } from '@keystar/ui/typography'
import {
  ariaDescribedByIds,
  type RJSFSchema,
  type WidgetProps,
} from '@rjsf/utils'
import { type ComponentProps, useId, useMemo } from 'react'
import { HexColorInput, HexColorPicker } from 'react-colorful'
import { z } from 'zod'

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const palettes = z
  .array(
    z.object({
      title: z.string(),
      columns: z.number().int().min(1).max(12),
      colors: z.array(z.tuple([z.string(), hex])),
    }),
  )
  .catch([])

const swatchGrid = css({
  display: 'grid',
  gap: 6,
  padding: '12px 3px 3px',
})

const swatch = css({
  width: 22,
  height: 22,
  border: '1px solid rgba(0,0,0,0.12)',
  borderRadius: 4,
  boxSizing: 'border-box',
  padding: 0,
  cursor: 'pointer',
  '&:hover, &:focus-visible, &[aria-pressed=true]': {
    outline: `2px solid ${tokenSchema.color.alias.focusRing}`,
    outlineOffset: 1,
  },
})

const picker = css({
  '& > div:first-child': { padding: 16 },
  '& .react-colorful': { width: '100%', height: 172, gap: 14 },
  '& .react-colorful__saturation': { border: 0, borderRadius: 4 },
  '& .react-colorful__hue': { height: 12, borderRadius: 8, marginInline: 5 },
  '& .react-colorful__pointer': { height: 16, width: 16 },
  '& label': {
    alignItems: 'center',
    display: 'flex',
    gap: 10,
    fontSize: 12,
    marginTop: 14,
    marginBottom: 6,
  },
  '& input': {
    backgroundColor: tokenSchema.color.scale.slate3,
    border: `1px solid ${tokenSchema.color.border.muted}`,
    borderRadius: 4,
    color: 'inherit',
    font: 'inherit',
    padding: '5px 8px',
    flex: 1,
    minWidth: 0,
    textTransform: 'uppercase',
    '&:focus': { outline: `2px solid ${tokenSchema.color.alias.focusRing}` },
  },
})

function HexInput({
  onChange,
  onBlur,
  ...props
}: ComponentProps<typeof HexColorInput>) {
  return (
    <HexColorInput
      {...props}
      onChange={(value) => {
        if (value.length === 7) onChange?.(value)
      }}
      onBlur={(event) => {
        const digits = event.currentTarget.value
        if (digits.length === 3) onChange?.(`#${digits.replace(/./g, '$&$&')}`)
        onBlur?.(event)
      }}
    />
  )
}

function ColorPanel({
  color,
  onChange,
  rootSchema,
}: {
  color: string
  onChange: (value: string) => void
  rootSchema: RJSFSchema
}) {
  const inputId = useId()
  const groups = useMemo(
    () => palettes.parse(rootSchema['ui:colorPresets']),
    [rootSchema],
  )
  return (
    <>
      <HexColorPicker color={color} onChange={onChange} />
      <label htmlFor={inputId}>
        <span className={swatch} style={{ backgroundColor: color }} />
        Hex
        <HexInput id={inputId} color={color} onChange={onChange} />
      </label>
      {groups.length > 0 && (
        <Tabs aria-label="預設色票" prominence="low">
          <TabList>
            {groups.map(({ title }) => (
              <Item key={title}>{title}</Item>
            ))}
          </TabList>
          <TabPanels>
            {groups.map(({ title, columns, colors }) => (
              <Item key={title}>
                <div
                  className={swatchGrid}
                  style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
                >
                  {colors.map(([name, code]) => (
                    <button
                      type="button"
                      key={name}
                      className={swatch}
                      style={{ backgroundColor: code, width: '100%' }}
                      title={`${name} · ${code}`}
                      aria-label={`${name} ${code}`}
                      aria-pressed={color.toLowerCase() === code.toLowerCase()}
                      onClick={() => onChange(code)}
                    />
                  ))}
                </div>
              </Item>
            ))}
          </TabPanels>
        </Tabs>
      )}
    </>
  )
}

export function ColorPicker({
  id,
  value,
  schema,
  label,
  registry,
  disabled,
  readonly,
  required,
  rawErrors,
  onChange,
  onBlur,
  onFocus,
}: WidgetProps) {
  const color = z.string().catch('').parse(value)
  const fallback = hex.catch('#000000').parse(schema.default)
  const selected = hex.catch(fallback).parse(color)
  return (
    <div
      className="config-color"
      style={{
        display: 'grid',
        gridTemplateColumns: '24px minmax(0,1fr)',
        gap: 5,
        alignItems: 'center',
      }}
    >
      <DialogTrigger type="popover" placement="left" hideArrow>
        <ActionButton
          aria-label={`選擇${label} ${selected}`}
          isDisabled={disabled || readonly}
          prominence="low"
          UNSAFE_style={{ width: 24, height: 24, minWidth: 24 }}
        >
          <span className={swatch} style={{ backgroundColor: selected }} />
        </ActionButton>
        {(close) => (
          <Dialog
            isDismissable
            onDismiss={close}
            UNSAFE_className={picker}
            UNSAFE_style={{ width: 286 }}
          >
            <Heading>{label}</Heading>
            <Content>
              <ColorPanel
                color={selected}
                onChange={onChange}
                rootSchema={registry.rootSchema}
              />
            </Content>
          </Dialog>
        )}
      </DialogTrigger>
      <HexInput
        id={id}
        type="text"
        color={color}
        placeholder={fallback.slice(1)}
        style={{ textTransform: 'uppercase' }}
        required={required}
        disabled={disabled}
        readOnly={readonly}
        aria-invalid={Boolean(rawErrors?.length)}
        aria-describedby={ariaDescribedByIds(id)}
        onChange={onChange}
        onBlur={(event) => {
          if (!required && !event.currentTarget.value) onChange(undefined)
          onBlur(id, color)
        }}
        onFocus={() => onFocus(id, color)}
      />
    </div>
  )
}
