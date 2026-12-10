// Runs inside the previewed page. The CMS preview proxy bundles it and adds it
// to every proxied HTML document.
import { finder, className as isWordLikeClass } from '@medv/finder'
import { connect, WindowMessenger } from 'penpal'
import type { GuestLayout, GuestMethods, HostMethods } from './iframe-bridge'

// Opaque-origin sandboxes throw on history writes, e.g. Storybook's URL sync.
for (const method of ['pushState', 'replaceState'] as const) {
  const original = history[method].bind(history)
  history[method] = (...args) => {
    try {
      original(...args)
    } catch {}
  }
}

let tracked: string[] = []

// Svelte's hashed class names change between builds.
const isStableClass = (name: string) =>
  isWordLikeClass(name) && !/^(s|svelte)-/.test(name)

const toPageRect = (element: Element) => {
  const { left, top, width, height } = element.getBoundingClientRect()
  return { x: left + scrollX, y: top + scrollY, width, height }
}

const describe = (element: Element) => {
  const tag = element.tagName.toLowerCase()
  const text =
    element.ariaLabel?.trim() ||
    (element.children.length <= 2 &&
      element.textContent?.trim().replace(/\s+/g, ' '))
  if (text)
    return `${tag} · ${text.length > 24 ? `${text.slice(0, 24)}…` : text}`
  return [
    tag,
    ...[...element.classList].filter(isStableClass).slice(0, 2),
  ].join('.')
}

void connect<HostMethods>({
  messenger: new WindowMessenger({
    remoteWindow: window.parent,
    allowedOrigins: [new URL(location.href).origin],
  }),
  methods: {
    hitTest: (x, y) => {
      const element = document.elementsFromPoint(x, y).find((candidate) => {
        const { width, height } = candidate.getBoundingClientRect()
        return !candidate.contains(document.body) && width >= 2 && height >= 2
      })
      return element
        ? {
            selector: finder(element, { className: isStableClass }),
            label: describe(element),
            rect: toPageRect(element),
          }
        : null
    },
    track: (selectors) => {
      tracked = selectors
    },
    reveal: ({ x, y, width, height }, selector) => {
      const element = selector ? document.querySelector(selector) : null
      const topmost = document.elementFromPoint(
        x + width / 2 - scrollX,
        y + height / 2 - scrollY,
      )
      const isVisible = element ? element.contains(topmost) : topmost
      if (isVisible) return
      if (element) {
        // Also scrolls nested containers.
        element.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
          inline: 'center',
        })
      } else {
        scrollTo({
          behavior: 'smooth',
          left: x + (width - innerWidth) / 2,
          top: y + (height - innerHeight) / 2,
        })
      }
    },
  } satisfies GuestMethods,
}).promise.then(async (host) => {
  await host.attach()
  let sent = ''
  // Comparing every frame covers scrolling, resizing, animation and late content.
  const sync = () => {
    requestAnimationFrame(sync)
    const layout: GuestLayout = {
      scrollX,
      scrollY,
      rects: Object.fromEntries(
        tracked.flatMap((selector) => {
          const element = document.querySelector(selector)
          const rect = element && toPageRect(element)
          return rect?.width && rect.height ? [[selector, rect]] : []
        }),
      ),
    }
    const next = JSON.stringify(layout)
    if (next === sent) return
    sent = next
    host.updateLayout(layout).catch(() => {})
  }
  sync()
})
