// `/preview-proxy/...` needs a session and redirects to `/preview-proxy/s/<token>/...`.
// Sandboxed iframes send no cookies, so the token authorizes their asset requests.
export function previewProxyOriginPath(
  protocol: string,
  host: string,
  token?: string,
): string {
  return `${token ? `/preview-proxy/s/${token}` : '/preview-proxy'}/${protocol}/${host}`
}

export function toPreviewProxyPath(url: URL, token?: string): string {
  const origin = previewProxyOriginPath(
    url.protocol.slice(0, -1),
    url.host,
    token,
  )
  return `${origin}${url.pathname}${url.search}`
}
