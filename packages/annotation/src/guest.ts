// Runs inside the previewed page. The CMS preview proxy bundles it and adds it
// to every proxied HTML document.
import { finder, className as isWordLikeClass } from '@medv/finder'
import { connect, WindowMessenger } from 'penpal'
import type { GuestLayout, GuestMethods, HostMethods } from './iframe-bridge'
import type { AnnotationRect } from './schema'

// Opaque-origin sandboxes throw on history writes, e.g. Storybook's URL sync.
for (const method of ['pushState', 'replaceState'] as const) {
  const original = history[method].bind(history)
  history[method] = (...args) => {
    try {
      original(...args)
    } catch {}
  }
}

let tracked = new Set<string>()

const findElement = (selector: string) => {
  try {
    return document.querySelector(selector)
  } catch {
    // One invalid saved selector must not stop updates for the other pins.
    tracked.delete(selector)
    return null
  }
}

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
      tracked = new Set(selectors)
    },
    reveal: ({ x, y, width, height }, selector) => {
      const element = selector ? findElement(selector) : null
      const topmost = document.elementFromPoint(
        x + width / 2 - scrollX,
        y + height / 2 - scrollY,
      )
      const isVisible = element ? element.contains(topmost) : topmost
      if (isVisible) return
      const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth'
      if (element) {
        // Also scrolls nested containers.
        element.scrollIntoView({
          behavior,
          block: 'center',
          inline: 'center',
        })
      } else {
        scrollTo({
          behavior,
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
    const rects: [string, AnnotationRect][] = []
    for (const selector of tracked) {
      const element = findElement(selector)
      const rect = element && toPageRect(element)
      if (rect?.width && rect.height) rects.push([selector, rect])
    }
    const layout: GuestLayout = {
      scrollX,
      scrollY,
      rects: Object.fromEntries(rects),
    }
    const next = JSON.stringify(layout)
    if (next === sent) return
    sent = next
    host.updateLayout(layout).catch(() => {})
  }
  sync()
})
