import { pipeline } from 'node:stream/promises'
import { build } from 'esbuild'
import type express from 'express'
import {
  PREVIEW_PROXY_PATH,
  parsePreviewSrc,
  proxyTarget,
  toPreviewSrc,
} from './contracts/preview-proxy'

/** Serves previews from the CMS origin with the annotation guest script added. */
export function registerPreviewProxy(app: express.Express) {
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

  app.get(`${PREVIEW_PROXY_PATH}{*path}`, async (req, res) => {
    const upstream = parsePreviewSrc(req.originalUrl)
    if (!upstream) {
      res.status(400).end()
      return
    }
    res.set({
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': 'sandbox allow-scripts',
    })
    const response = await fetch(upstream, {
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    })
    const location = response.headers.get('location')
    if (location && response.status >= 300 && response.status < 400) {
      await response.body?.cancel()
      const destination = proxyTarget(URL.parse(location, upstream))
      if (destination) res.redirect(response.status, toPreviewSrc(destination))
      else res.status(502).end()
      return
    }

    const type =
      response.headers.get('content-type') ?? 'application/octet-stream'
    res.status(response.status).set('Content-Type', type)
    if (!response.body) {
      res.end()
      return
    }
    const mediaType = type.split(';', 1)[0]?.trim().toLowerCase()
    if (mediaType !== 'text/html' && mediaType !== 'text/css') {
      await pipeline(response.body, res)
      return
    }
    const text = (await response.text()).replaceAll(
      /((?:src|href)=["']|url\(\s*["']?)\/(?!\/)/gi,
      `$1${PREVIEW_PROXY_PATH}${upstream.host}/`,
    )
    if (mediaType === 'text/css') {
      res.send(text)
      return
    }
    const script = `<script>${await guestScript}</script>`
    res.send(text.replace(/<head\b[^>]*>/i, (head) => head + script))
  })
}
