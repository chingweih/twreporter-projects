// Runs inside the previewed page. The CMS preview proxy bundles it and adds it
// to every proxied HTML document.
import { finder, className as isWordLikeClass } from '@medv/finder'
import { connect, type RemoteProxy, WindowMessenger } from 'penpal'
import {
  ANNOTATION_BRIDGE_CHANNEL,
  type BridgeScrollRequest,
  type BridgeTarget,
  type GuestMethods,
  type HostMethods,
} from './iframe-bridge'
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

// Svelte's hashed class names change between builds, so selectors and labels skip them.
const ignoredClassPrefixes = ['s-', 'svelte-']
let tracked: string[] = []

const isUsefulClass = (name: string) =>
  isWordLikeClass(name) &&
  !ignoredClassPrefixes.some((prefix) => name.startsWith(prefix))

const toRect = (element: Element): AnnotationRect | null => {
  const rect = element.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
    ? { x: rect.left, y: rect.top, width: rect.width, height: rect.height }
    : null
}

const describe = (element: Element) => {
  const tag = element.tagName.toLowerCase()
  const ariaLabel = element.getAttribute('aria-label')?.trim()
  if (ariaLabel) return `${tag} · ${ariaLabel.slice(0, 28)}`
  const text = element.textContent?.trim().replace(/\s+/g, ' ')
  if (text && element.children.length <= 2) {
    return `${tag} · ${text.length > 24 ? `${text.slice(0, 24)}…` : text}`
  }
  const classes = [...element.classList].filter(isUsefulClass).slice(0, 2)
  return classes.length ? `${tag}.${classes.join('.')}` : tag
}

const hitTest = (x: number, y: number): BridgeTarget | null => {
  for (const element of document.elementsFromPoint(x, y)) {
    if (element === document.documentElement || element === document.body) {
      continue
    }
    const rect = toRect(element)
    if (!rect || rect.width < 2 || rect.height < 2) continue
    return {
      selector: finder(element, { className: isUsefulClass }),
      label: describe(element),
      rect,
    }
  }
  return null
}

const metrics = () => {
  const root = document.scrollingElement ?? document.documentElement
  return {
    scrollX: root.scrollLeft,
    scrollY: root.scrollTop,
    scrollWidth: Math.max(window.innerWidth, root.scrollWidth),
    scrollHeight: Math.max(window.innerHeight, root.scrollHeight),
  }
}

const trackedRects = () =>
  Object.fromEntries(
    tracked.map((selector) => {
      try {
        const element = document.querySelector(selector)
        return [selector, element && toRect(element)]
      } catch {
        return [selector, null]
      }
    }),
  )

const isScrollable = (overflow: string, scroll: number, client: number) =>
  (overflow === 'auto' || overflow === 'scroll') && scroll > client

// Centers the element inside every scrollable ancestor, then returns its
// document-space center.
const revealInAncestors = (element: Element) => {
  for (
    let ancestor = element.parentElement;
    ancestor && ancestor !== document.body;
    ancestor = ancestor.parentElement
  ) {
    const style = getComputedStyle(ancestor)
    const scrollY = isScrollable(
      style.overflowY,
      ancestor.scrollHeight,
      ancestor.clientHeight,
    )
    const scrollX = isScrollable(
      style.overflowX,
      ancestor.scrollWidth,
      ancestor.clientWidth,
    )
    if (!scrollX && !scrollY) continue
    const inner = element.getBoundingClientRect()
    const outer = ancestor.getBoundingClientRect()
    ancestor.scrollTo({
      behavior: 'instant',
      left: scrollX
        ? ancestor.scrollLeft +
          (inner.left - outer.left) -
          (outer.width - inner.width) / 2
        : undefined,
      top: scrollY
        ? ancestor.scrollTop +
          (inner.top - outer.top) -
          (outer.height - inner.height) / 2
        : undefined,
    })
  }
  const rect = toRect(element)
  return rect
    ? {
        x: rect.x + rect.width / 2 + window.scrollX,
        y: rect.y + rect.height / 2 + window.scrollY,
      }
    : null
}

const scrollTo = ({ selector, x, y }: BridgeScrollRequest) => {
  let target = x !== undefined && y !== undefined ? { x, y } : null
  try {
    const element = selector ? document.querySelector(selector) : null
    if (element) target = revealInAncestors(element) ?? target
  } catch {}
  if (!target) return
  const viewX = target.x - window.scrollX
  const viewY = target.y - window.scrollY
  const marginX = Math.min(48, window.innerWidth / 4)
  const marginY = Math.min(48, window.innerHeight / 4)
  const needsX = viewX < marginX || viewX > window.innerWidth - marginX
  const needsY = viewY < marginY || viewY > window.innerHeight - marginY
  if (needsX || needsY) {
    window.scrollTo({
      behavior: 'smooth',
      left: needsX ? target.x - window.innerWidth / 2 : undefined,
      top: needsY ? target.y - window.innerHeight / 2 : undefined,
    })
  }
  scheduleLayout()
}

let host: RemoteProxy<HostMethods> | null = null
let layoutScheduled = false

function scheduleLayout() {
  if (!host || layoutScheduled) return
  layoutScheduled = true
  requestAnimationFrame(() => {
    layoutScheduled = false
    void host?.layout(metrics(), trackedRects()).catch(() => {})
  })
}

if (window.parent !== window) {
  const connection = connect<HostMethods>({
    messenger: new WindowMessenger({
      remoteWindow: window.parent,
      allowedOrigins: [new URL(location.href).origin],
    }),
    channel: ANNOTATION_BRIDGE_CHANNEL,
    methods: {
      hitTest,
      track: (selectors) => {
        tracked = selectors
        scheduleLayout()
      },
      scrollTo,
    } satisfies GuestMethods,
  })
  void connection.promise.then(async (remote) => {
    host = remote
    await remote.attach()
    scheduleLayout()
  })

  const onUserInput = () => void host?.userInput().catch(() => {})
  for (const type of ['wheel', 'pointerdown', 'touchstart']) {
    window.addEventListener(type, onUserInput, { passive: true, capture: true })
  }
  document.addEventListener('scroll', scheduleLayout, {
    passive: true,
    capture: true,
  })
  window.addEventListener('resize', scheduleLayout, { passive: true })
  window.addEventListener('load', scheduleLayout)
  new MutationObserver(scheduleLayout).observe(document.documentElement, {
    attributes: true,
    characterData: true,
    childList: true,
    subtree: true,
  })
  document.addEventListener(
    'DOMContentLoaded',
    () => new ResizeObserver(scheduleLayout).observe(document.body),
    { once: true },
  )
}
