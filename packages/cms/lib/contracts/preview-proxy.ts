import { graphComponents } from '../../constants/components'

// The proxy needs no login, so every preset must be on a public https origin.
const PROXIED_ORIGINS = new Set(
  graphComponents.map(({ previewUrl }) => new URL(previewUrl).origin),
)

export const PREVIEW_PROXY_PATH = '/preview-proxy/'

export const proxyTarget = (url: URL | null) =>
  url?.protocol === 'https:' &&
  PROXIED_ORIGINS.has(url.origin) &&
  !url.username &&
  !url.password
    ? url
    : null

/** Returns the proxied path, or the URL itself when its origin is not proxied. */
export const toPreviewSrc = (url: URL) =>
  proxyTarget(url)
    ? `${PREVIEW_PROXY_PATH}${url.host}${url.pathname}${url.search}${url.hash}`
    : url.href

export function parsePreviewSrc(src: string) {
  return proxyTarget(
    URL.parse(`https://${src.slice(PREVIEW_PROXY_PATH.length)}`),
  )
}
