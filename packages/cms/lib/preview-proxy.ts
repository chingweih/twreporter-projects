import { createHmac, timingSafeEqual } from 'node:crypto'
import { build } from 'esbuild'
import type express from 'express'
import { env } from '../env'
import type { Context } from '../generated/keystone/types'
import {
  previewProxyOriginPath,
  toPreviewProxyPath,
} from './contracts/preview-proxy'

const PROXY_TIMEOUT_MS = 10_000
const MAX_PROXY_HTML_BYTES = 5 * 1024 * 1024
const MAX_PROXY_ASSET_BYTES = 15 * 1024 * 1024
const PREVIEW_TOKEN_TTL_MS = 12 * 60 * 60 * 1000

const BLOCKED_ORIGIN_MESSAGE =
  'Preview proxy blocked: upstream origin is not in PREVIEW_PROXY_ALLOWED_ORIGINS.'

// A token is `<expiry hex>.<signature>`, scoped to one upstream origin.
function tokenSignature(expHex: string, origin: string): string {
  return createHmac('sha256', env.SESSION_SECRET)
    .update(`${expHex}:${origin}`)
    .digest('hex')
    .slice(0, 32)
}

function signPreviewToken(origin: string): string {
  const expHex = (Date.now() + PREVIEW_TOKEN_TTL_MS).toString(16)
  return `${expHex}.${tokenSignature(expHex, origin)}`
}

function verifyPreviewToken(token: string, origin: string): boolean {
  const [expHex, sig] = token.split('.')
  if (!expHex || !sig || sig.length !== 32) return false
  const expiresAt = Number.parseInt(expHex, 16)
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return false
  return timingSafeEqual(
    Buffer.from(sig),
    Buffer.from(tokenSignature(expHex, origin)),
  )
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308])

function parseProxyUpstreamUrl(
  req: express.Request,
  allowedOrigins: ReadonlySet<string>,
  token?: string,
): URL | null {
  const protocol = String(req.params.protocol)
  if (protocol !== 'http' && protocol !== 'https') return null
  const host = String(req.params.host)
  const rawPrefix = previewProxyOriginPath(protocol, host, token)
  if (!req.originalUrl.startsWith(rawPrefix)) return null
  const suffix = req.originalUrl.slice(rawPrefix.length)
  if (suffix.length > 0 && !suffix.startsWith('/') && !suffix.startsWith('?')) {
    return null
  }
  const normalizedSuffix = suffix.startsWith('/') ? suffix : `/${suffix}`
  const upstream = URL.parse(`${protocol}://${host}${normalizedSuffix}`)
  if (
    !upstream ||
    upstream.username ||
    upstream.password ||
    !allowedOrigins.has(upstream.origin)
  ) {
    return null
  }
  return upstream
}

async function readBoundedBuffer(
  response: Response,
  maxBytes: number,
): Promise<Buffer | null> {
  const declaredLength = Number(response.headers.get('content-length') ?? 0)
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    return null
  }
  const reader = response.body?.getReader()
  if (!reader) {
    const buffer = Buffer.from(await response.arrayBuffer())
    return buffer.byteLength <= maxBytes ? buffer : null
  }
  const chunks: Uint8Array[] = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks)
}

// Rewrites root-relative URLs to stay under the tokenized proxy path and
// injects the annotation guest script.
function prepareSandboxedHtml(
  html: string,
  proxyOriginPrefix: string,
  guestScript: string,
): string {
  const rewritten = html.replaceAll(
    /((?:src|href)=['"])\/(?!\/)/gi,
    `$1${proxyOriginPrefix}/`,
  )
  const scriptTag = `<script>${guestScript}</script>`
  if (/<head[^>]*>/i.test(rewritten)) {
    return rewritten.replace(/<head[^>]*>/i, (match) => `${match}${scriptTag}`)
  }
  return `${scriptTag}${rewritten}`
}

async function sendSandboxedUpstream(
  upstream: URL,
  token: string,
  allowedOrigins: ReadonlySet<string>,
  guestScript: Promise<string>,
  res: express.Response,
): Promise<void> {
  const response = await fetch(upstream, {
    redirect: 'manual',
    signal: AbortSignal.timeout(PROXY_TIMEOUT_MS),
  })
  if (REDIRECT_STATUSES.has(response.status)) {
    const location = response.headers.get('location')
    const nextUrl = location ? URL.parse(location, upstream) : null
    if (!nextUrl || !allowedOrigins.has(nextUrl.origin)) {
      res
        .status(400)
        .type('text/plain')
        .send('Preview proxy blocked: redirect target origin is not allowed.')
      return
    }
    const nextToken =
      nextUrl.origin === upstream.origin
        ? token
        : signPreviewToken(nextUrl.origin)
    res
      .set('Access-Control-Allow-Origin', '*')
      .set('Cache-Control', 'no-store')
      .redirect(response.status, toPreviewProxyPath(nextUrl, nextToken))
    return
  }

  const contentType =
    response.headers.get('content-type') ?? 'application/octet-stream'
  res
    .status(response.status)
    .set('Access-Control-Allow-Origin', '*')
    .set('Cache-Control', 'no-store')
    .set(
      'Content-Security-Policy',
      "sandbox allow-scripts; frame-ancestors 'self'",
    )

  const isHtml = contentType.includes('text/html')
  const body = await readBoundedBuffer(
    response,
    isHtml ? MAX_PROXY_HTML_BYTES : MAX_PROXY_ASSET_BYTES,
  )
  if (!body) {
    res.status(502).end()
    return
  }
  if (!isHtml && !contentType.includes('text/css')) {
    res.set('Content-Type', contentType).send(body)
    return
  }

  const proxyOriginPrefix = previewProxyOriginPath(
    upstream.protocol.slice(0, -1),
    upstream.host,
    token,
  )
  // CSS resolves root-relative url() against the CMS origin, not the proxy path.
  const text = body
    .toString('utf8')
    .replaceAll(/(url\(\s*['"]?)\/(?!\/)/gi, `$1${proxyOriginPrefix}/`)
  if (!isHtml) {
    res.set('Content-Type', contentType).send(text)
    return
  }
  res
    .type('html')
    .send(prepareSandboxedHtml(text, proxyOriginPrefix, await guestScript))
}

export function registerPreviewProxy(app: express.Express, context: Context) {
  const allowedProxyOrigins = new Set(env.PREVIEW_PROXY_ALLOWED_ORIGINS)
  const guestScript = build({
    stdin: {
      contents: "import '@data-reporter/annotation/guest'",
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
  }).then(({ outputFiles: [output] }) =>
    (output?.text ?? '').replaceAll('</script', '<\\/script'),
  )

  app.get(
    '/preview-proxy/s/:token/:protocol/:host/{*path}',
    async (req, res, next) => {
      if (req.get('sec-fetch-dest') === 'document') {
        res.status(403).end()
        return
      }
      const token = String(req.params.token)
      const upstream = parseProxyUpstreamUrl(req, allowedProxyOrigins, token)
      if (!upstream) {
        res.status(400).type('text/plain').send(BLOCKED_ORIGIN_MESSAGE)
        return
      }
      if (!verifyPreviewToken(token, upstream.origin)) {
        res.status(403).end()
        return
      }
      try {
        await sendSandboxedUpstream(
          upstream,
          token,
          allowedProxyOrigins,
          guestScript,
          res,
        )
      } catch (error) {
        next(error)
      }
    },
  )

  app.get('/preview-proxy/:protocol/:host/{*path}', async (req, res) => {
    const requestContext = await context.withRequest(req, res)
    if (res.destroyed) return
    if (!requestContext.session) {
      res.status(401).end()
      return
    }
    const dest = req.get('sec-fetch-dest')
    const site = req.get('sec-fetch-site')
    if (dest === 'document' || (site && site !== 'same-origin')) {
      res.status(403).end()
      return
    }
    const upstream = parseProxyUpstreamUrl(req, allowedProxyOrigins)
    if (!upstream) {
      res.status(400).type('text/plain').send(BLOCKED_ORIGIN_MESSAGE)
      return
    }
    const token = signPreviewToken(upstream.origin)
    res
      .set('Cache-Control', 'no-store')
      .redirect(302, toPreviewProxyPath(upstream, token))
  })
}
