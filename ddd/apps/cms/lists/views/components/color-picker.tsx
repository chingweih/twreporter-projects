import { css } from '@keystar/ui/style'
import { ariaDescribedByIds, type WidgetProps } from '@rjsf/utils'
import { z } from 'zod'

export function ColorPicker({
  id,
  value,
  label,
  disabled,
  readonly,
  required,
  rawErrors,
  onChange,
  onBlur,
  onFocus,
}: WidgetProps) {
  const color = z.string().catch('').parse(value)
  return (
    <div
      className={css({
        display: 'grid',
        gap: 7,
        gridTemplateColumns: '36px minmax(0, 1fr)',
        '& input[type="color"]': {
          height: 30,
          padding: 3,
          cursor: 'pointer',
        },
      })}
    >
      <input
        type="color"
        value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : '#000000'}
        aria-label={`${label} picker`}
        disabled={disabled || readonly}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => onBlur(id, color)}
        onFocus={() => onFocus(id, color)}
      />
      <input
        id={id}
        type="text"
        value={color}
        placeholder="#000000"
        maxLength={7}
        required={required}
        disabled={disabled}
        readOnly={readonly}
        aria-invalid={Boolean(rawErrors?.length)}
        aria-describedby={ariaDescribedByIds(id)}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => onBlur(id, color)}
        onFocus={() => onFocus(id, color)}
      />
    </div>
  )
}
