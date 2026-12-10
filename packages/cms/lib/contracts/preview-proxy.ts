import { graphComponents } from '../../constants/components'

// The proxy needs no login, so every preset must be on a public https origin.
const PROXIED_ORIGINS = new Set(
  graphComponents.map(({ previewUrl }) => new URL(previewUrl).origin),
)

export const PREVIEW_PROXY_PATH = '/preview-proxy/'

/** Returns the proxied path, or the URL itself when its origin is not proxied. */
export const toPreviewSrc = (url: URL) =>
  PROXIED_ORIGINS.has(url.origin)
    ? `${PREVIEW_PROXY_PATH}${url.host}${url.pathname}${url.search}`
    : url.href

export function parsePreviewSrc(src: string) {
  const url = URL.parse(`https://${src.slice(PREVIEW_PROXY_PATH.length)}`)
  return url && PROXIED_ORIGINS.has(url.origin) ? url : null
}
