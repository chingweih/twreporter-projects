const storybook =
  process.env.NODE_ENV === 'development'
    ? 'http://localhost:5173'
    : 'https://projects.twreporter.org/twreporter/ddd/shared/storybook'

export const graphComponents = [
  { name: '表格', id: 'table' },
  { name: '柱狀圖', id: 'barchart' },
  { name: '折線圖', id: 'linechart' },
  { name: '散布圖', id: 'scatterchart' },
  { name: '抖動散布圖', id: 'jitterchart' },
].map(({ name, id }) => ({
  name,
  previewUrl: `${storybook}/iframe.html?id=components-${id}--default&viewMode=story`,
}))
