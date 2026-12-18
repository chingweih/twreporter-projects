# shared

Shared components and layouts for graphics.

## Configure the CMS sidebar

Define the data with Zod. Add labels and short descriptions with `.meta()`. Use `defineEditor` to arrange the controls. It returns the same Zod type and adds the CMS metadata when the component sends or builds its JSON Schema.

```ts
import { z } from 'zod'
import {
  defineEditor,
  editorField,
} from '@lab-reporter/ddd-shared/utils/graphic/config-schema.ts'

const caption = defineEditor(
  z.object({
    title: z.string().meta({ title: '標題' }),
    description: z.string().meta({ title: '說明' }),
  }),
  { fields: { description: { widget: 'textarea', rows: 3 } } },
)

const config = z.object({
  series: editorField(z.string().meta({ title: '系列' }), { column: true }),
  showLabels: z.boolean().meta({ title: '顯示標籤' }),
  size: z.number().positive().meta({ title: '字級' }),
  captions: z.array(caption).meta({ title: '圖說' }),
})

export const configSchema = defineEditor(config, {
  groups: [
    { title: '資料與標籤', rows: ['series', ['showLabels', 'size']] },
    { title: '文字', rows: ['captions'] },
  ],
  fields: {
    size: { showWhen: { showLabels: true } },
    captions: { titleTemplate: '{{title}} • {{description}}' },
  },
})
```

The first group opens by default. Each row takes one full-width field or two side-by-side fields. Ungrouped fields appear at the end. Use `editorField` for options that travel with a reusable field, such as CSV column suggestions.

| Option                                                        | Effect                                                                 |
| ------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `showWhen: { mode: 'grouped' }`                               | Show when the sibling field equals this value                          |
| `showWhen: { mode: ['stacked', 'stacked-percent'] }`          | Show for either value                                                  |
| `showWhen: 'styleColumn'`                                     | Show when the sibling has a truthy value                               |
| `widget: 'radio', enumNames: { left: '靠左', right: '靠右' }` | Show a segmented control with labels keyed by saved value              |
| `optionsFrom: { field: 'letters', valueKey: 'id' }`           | Pick a string from the current items in a root list                    |
| `widget: 'color'`                                             | Edit a six-digit hex value with the layout palette or color picker     |
| `titleKey: 'name'`                                            | Collapse list items under one field's value                            |
| `titleTemplate: '{{name}} • {{role}}'`                        | Combine text, numbers or booleans from the same item in its heading    |
| `layout: 'pair'`                                              | Lay out a nested object's fields in two columns                        |
| `layout: 'two-column'`                                        | Place two consecutive short fields side by side in an ungrouped object |

Conditions use the sibling's default when its value is missing. Hiding a field keeps its saved value. Configure each nested object with its own `defineEditor` call to preserve declaration order after a database round trip.

### Use a list as a dropdown

Set `optionsFrom` in `defineEditor`. It infers `field` from the schema's lists and `valueKey` from the selected list's string properties. A standalone `editorField` has no source schema.

For a nested editor, pass the source schema as `root` and extend it to build the final config. Use `satisfies OptionsFrom` when several dropdowns share a source.

```ts
import type { OptionsFrom } from '@lab-reporter/ddd-shared/utils/graphic/config-schema.ts'

const assets = z.object({
  letters: z.array(z.object({ id: z.string(), pageCount: z.number() })),
})
const letterOptions = {
  field: 'letters',
  valueKey: 'id',
} satisfies OptionsFrom<typeof assets>

const step = defineEditor(z.object({ letter: z.string() }), {
  root: assets,
  fields: { letter: { optionsFrom: letterOptions } },
})
const story = assets.extend({ steps: z.array(step) })
```
