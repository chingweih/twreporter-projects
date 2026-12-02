import { Item, Picker } from '@keystar/ui/picker'
import { controller as virtualController } from '@keystone-6/core/fields/types/virtual/views'
import type { FieldProps } from '@keystone-6/core/types'
import { useAtomValue } from 'jotai'
import { graphComponents } from '../../constants/components'
import type { GraphCreateInput } from '../../generated/keystone/types'
import { previewUrlWriterAtom } from './use-graphic-sync'

const createOptions = [
  { name: '不使用預設', previewUrl: '' },
  ...graphComponents,
]

export function controller(config: Parameters<typeof virtualController>[0]) {
  return {
    ...virtualController(config),
    defaultValue: '',
    deserialize: () => '',
    // On creation the preset supplies the hidden preview URL.
    serialize: (previewUrl: string): Pick<GraphCreateInput, 'previewUrl'> =>
      previewUrl ? { previewUrl } : {},
  }
}

export function Field({
  field,
  itemValue,
  value,
  onChange,
}: FieldProps<typeof controller>) {
  const writer = useAtomValue(previewUrlWriterAtom)
  const select =
    onChange ??
    (writer?.graphId === itemValue.id ? writer?.onChange : undefined)
  return (
    <Picker
      label={field.label}
      value={onChange ? value : null}
      items={onChange ? createOptions : graphComponents}
      isDisabled={!select}
      onChange={(url) => select?.(String(url ?? ''))}
      width="100%"
    >
      {(component) => <Item key={component.previewUrl}>{component.name}</Item>}
    </Picker>
  )
}
