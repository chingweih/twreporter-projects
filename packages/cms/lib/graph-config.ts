import {
  getUiOptions,
  isObject,
  type Registry,
  type UIOptionsType,
  type UiSchema,
} from '@rjsf/utils'
import { z } from 'zod'
import type { createCsvSuggestions } from './csv'
import { jsonObjectSchema } from './json'

const textLayouts = {
  pair: 'config-pair',
  'two-column': 'config-text-two-column',
  'single-column': 'config-text-single-column',
  'no-title': 'config-text-no-title',
} as const

const titleOption = z.string().catch('')
const titleValue = z.union([z.string(), z.number(), z.boolean()]).catch('')
const csvHint = z.object({
  column: z.string(),
  fallbackColumn: z.string().optional(),
  fallbackHeader: z.string().optional(),
})

export function csvExamples(
  { formContext, rootSchema }: Registry,
  options: UIOptionsType,
): string[] | undefined {
  const {
    csv,
    config,
  }: {
    csv?: ReturnType<typeof createCsvSuggestions>
    config: z.infer<typeof jsonObjectSchema>
  } = formContext
  if (!csv) return
  if (options.column) return csv.columns
  if (!options.csvHint) return
  const hint = csvHint.safeParse(options.csvHint)
  if (!hint.success) return

  const binding = (key: string) => {
    const property = rootSchema.properties?.[key]
    const value =
      config[key] ?? (isObject(property) ? property.default : undefined)
    return typeof value === 'string' ? value.trim() : ''
  }
  const { column, fallbackColumn, fallbackHeader } = hint.data
  const selected = binding(column)
  if (selected) return csv.values(selected)
  if (fallbackColumn) return csv.values(binding(fallbackColumn))
  if (fallbackHeader) {
    const header = binding(fallbackHeader)
    if (csv.columns.includes(header)) return [header]
  }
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
    const hints = jsonObjectSchema.catch({}).parse(options.csvHints)
    Object.entries(hints).forEach(([field, hint]) => {
      itemUiSchema[field] = { ...itemUiSchema[field], 'ui:csvHint': hint }
    })
    const key = titleOption.parse(options.titleKey)
    const template =
      titleOption.parse(options.titleTemplate) || (key && `{{${key}}}`)
    uiSchema.items = template
      ? (item) => {
          const title = template
            .replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, field: string) =>
              String(titleValue.parse(item?.[field])),
            )
            .trim()
            .replace(/^[•·]\s*|\s*[•·]$/g, '')
          return { ...itemUiSchema, 'ui:title': title || undefined }
        }
      : itemUiSchema
  }
  return uiSchema
}
