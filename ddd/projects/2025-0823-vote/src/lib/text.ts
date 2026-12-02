import type { GeoJsonProperties } from 'geojson'

export function textTemplate(
  data: NonNullable<GeoJsonProperties>,
  template: string,
) {
  return template.replace(/{{(.*?)}}/g, (_match, key: string) => {
    return String(data[key.trim()] ?? '')
  })
}
