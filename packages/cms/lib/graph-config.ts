import { getUiOptions, type UiSchema } from '@rjsf/utils'
import { z } from 'zod'
import { jsonObjectSchema } from './json'

const textLayouts = {
  pair: 'config-pair',
  'two-column': 'config-text-two-column',
  'single-column': 'config-text-single-column',
  'no-title': 'config-text-no-title',
} as const

const titleOption = z.string().catch('')
const titleValue = z.union([z.string(), z.number(), z.boolean()]).catch('')

function itemTitle(template: string, item?: z.infer<typeof jsonObjectSchema>) {
  return template
    .replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, key: string) =>
      String(titleValue.parse(item?.[key])),
    )
    .trim()
    .replace(/^[•·]\s*|\s*[•·]$/g, '')
}

export function extractUiSchema(
  schema: z.infer<typeof jsonObjectSchema>,
): UiSchema {
  const uiSchema: UiSchema = Object.fromEntries(
    Object.entries(schema).filter(([key]) => key.startsWith('ui:')),
  )
  if (
    schema.type === 'string' &&
    !schema.enum &&
    !('ui:emptyValue' in uiSchema)
  )
    uiSchema['ui:emptyValue'] = ''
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
    const key = titleOption.parse(options.titleKey)
    const template =
      titleOption.parse(options.titleTemplate) || (key && `{{${key}}}`)
    uiSchema.items = template
      ? (item) => ({
          ...itemUiSchema,
          'ui:title': itemTitle(template, item) || undefined,
        })
      : itemUiSchema
  }
  return uiSchema
}
