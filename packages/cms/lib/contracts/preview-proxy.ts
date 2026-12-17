export const PREVIEW_PROXY_PATH = '/preview-proxy/'
// Module requests need the CMS origin to send the IAP session cookie.
export const PREVIEW_SANDBOX = 'allow-scripts allow-same-origin'

// Proxied scripts run with the same privileges as the CMS.
export const proxyTarget = (url: URL | null) =>
  url?.protocol === 'https:' &&
  url.host.endsWith('.twreporter.org') &&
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
