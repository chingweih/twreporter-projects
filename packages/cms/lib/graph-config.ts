import { getUiOptions, type UiSchema } from '@rjsf/utils'
import { z } from 'zod'
import { jsonObjectSchema } from './json'

const textLayouts = {
  'two-column': 'config-text-two-column',
  'single-column': 'config-text-single-column',
  'no-title': 'config-text-no-title',
} as const

export function extractUiSchema(
  schema: z.infer<typeof jsonObjectSchema>,
): UiSchema {
  const uiSchema: UiSchema = {}
  if (schema.type === 'string' && !schema.enum) uiSchema['ui:emptyValue'] = ''
  for (const [key, value] of Object.entries(schema)) {
    if (key.startsWith('ui:')) uiSchema[key] = value
  }
  const options = getUiOptions(uiSchema)
  const layout = Object.entries(textLayouts).find(
    ([name]) => name === options.layout,
  )
  if (layout) uiSchema['ui:classNames'] = layout[1]
  if (options.layout === 'no-title') {
    uiSchema['ui:placeholder'] = z.string().catch('').parse(schema.title)
  }
  const properties = jsonObjectSchema.catch({}).parse(schema.properties)
  for (const [name, value] of Object.entries(properties)) {
    const property = jsonObjectSchema.safeParse(value)
    if (property.success) uiSchema[name] = extractUiSchema(property.data)
  }
  const variants = z.array(jsonObjectSchema).safeParse(schema.oneOf)
  if (variants.success) uiSchema.oneOf = variants.data.map(extractUiSchema)
  const items = jsonObjectSchema.safeParse(schema.items)
  if (items.success) {
    const itemUiSchema = extractUiSchema(items.data)
    const titleKey = z.string().safeParse(options.titleKey)
    uiSchema.items = titleKey.success
      ? (itemData) => {
          const item = jsonObjectSchema.safeParse(itemData)
          const value = z
            .union([z.string(), z.number(), z.boolean()])
            .safeParse(item.success ? item.data[titleKey.data] : undefined)
          return {
            ...itemUiSchema,
            'ui:title': value.success ? String(value.data) : undefined,
          }
        }
      : itemUiSchema
  }
  return uiSchema
}
