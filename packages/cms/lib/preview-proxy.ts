import { build } from 'esbuild'
import type express from 'express'
import {
  PREVIEW_PROXY_PATH,
  parsePreviewSrc,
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
    const response = await fetch(upstream, {
      signal: AbortSignal.timeout(10_000),
    })
    if (response.redirected) {
      res.redirect(toPreviewSrc(new URL(response.url)))
      return
    }

    const type = response.headers.get('content-type') ?? ''
    res.status(response.status).set({
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'no-store',
      // Keeps upstream scripts away from the CMS session.
      'Content-Security-Policy': 'sandbox allow-scripts',
      'Content-Type': type,
    })
    if (!/^text\/(html|css)/.test(type)) {
      res.send(Buffer.from(await response.arrayBuffer()))
      return
    }
    const text = (await response.text()).replaceAll(
      /((?:src|href)=["']|url\(\s*["']?)\/(?!\/)/gi,
      `$1${PREVIEW_PROXY_PATH}${upstream.host}/`,
    )
    const script = `<script>${await guestScript}</script>`
    res.send(
      type.startsWith('text/html')
        ? text.replace(/<head[^>]*>/i, (head) => head + script)
        : text,
    )
  })
}
