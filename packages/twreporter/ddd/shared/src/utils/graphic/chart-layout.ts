// Chart measurements are in pixels unless a different unit is specified.
export const chartLayout = {
  plotTopPadding: 10,
  xAxisHeight: 26,
  tickLabelGap: 8,
  estimatedCharWidth: 8,
  baseFontSize: 14,
  labelLineHeightEm: 1.2,
  mobileTicksMaxWidth: 580,
} as const

export function estimateLabelWidth(label: string) {
  return label.length * chartLayout.estimatedCharWidth
}
