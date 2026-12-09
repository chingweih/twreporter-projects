export const graphComponents = [
  {
    name: '表格',
    schemaUrl:
      'https://projects.twreporter.org/twreporter/ddd/shared/components/table/table.schema.json',
    previewUrl:
      'https://projects.twreporter.org/twreporter/ddd/shared/storybook/iframe.html?id=components-table--default&viewMode=story',
  },
]

export const defaultPreviewProxyOrigins: readonly string[] = Array.from(
  new Set(
    graphComponents.flatMap(({ previewUrl }) => {
      const parsed = URL.parse(previewUrl)
      return parsed ? [parsed.origin] : []
    }),
  ),
)
