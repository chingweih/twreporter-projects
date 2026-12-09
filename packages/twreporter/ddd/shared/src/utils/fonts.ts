export const fontUrl = {
  default:
    'https://fonts.googleapis.com/css2?family=Roboto+Slab:wght@400..700&family=Noto+Sans+TC:wght@400..700&display=swap',
  chenYuluoyanThin:
    'https://projects.twreporter.org/twreporter/ddd/shared/fonts/ChenYuluoyan-2.0-Thin.woff2',
  notoSansMyanmar:
    'https://fonts.googleapis.com/css2?family=Noto+Sans+Myanmar:wght@100..900&display=swap',
} as const

const woff2Extension = '.woff2'

export type FontStylesheetLink = {
  kind: 'preconnect' | 'stylesheet'
  href: string
  crossOrigin: string
}

export type FontFaceLink = {
  kind: 'font-face'
  href: string
  family: string
  css: string
}

export type FontLink = FontStylesheetLink | FontFaceLink

function cssString(value: string) {
  return value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')
}

export function fontFamilyFromWoff2Url(href: string) {
  const path = href.split(/[?#]/)[0] ?? href
  const fileName = path.slice(path.lastIndexOf('/') + 1)
  if (!fileName.toLowerCase().endsWith(woff2Extension)) return
  const family = fileName.slice(0, -woff2Extension.length)
  if (family.length === 0) return
  return family
}

function fontFaceCss(family: string, href: string) {
  return [
    '@font-face {',
    `  font-family: "${cssString(family)}";`,
    `  src: url("${cssString(href)}") format("woff2");`,
    '  font-weight: 100 900;',
    '  font-style: normal;',
    '  font-display: swap;',
    '}',
  ].join('\n')
}

export function fontLinks(fontUrls: readonly string[]): FontLink[] {
  const links: FontLink[] = [
    {
      kind: 'preconnect',
      href: 'https://fonts.googleapis.com',
      crossOrigin: '',
    },
    {
      kind: 'preconnect',
      href: 'https://fonts.gstatic.com',
      crossOrigin: 'anonymous',
    },
    {
      kind: 'stylesheet',
      href: fontUrl.default,
      crossOrigin: 'anonymous',
    },
  ]
  for (const href of fontUrls) {
    const family = fontFamilyFromWoff2Url(href)
    if (family) {
      links.push({
        kind: 'font-face',
        href,
        family,
        css: fontFaceCss(family, href),
      })
    } else {
      links.push({ kind: 'stylesheet', href, crossOrigin: 'anonymous' })
    }
  }
  return links
}
