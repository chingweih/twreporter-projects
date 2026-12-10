import type { AnnotationElement, AnnotationRect } from './schema'

/** Page pixels, like the saved marks. */
export type GuestLayout = {
  scrollX: number
  scrollY: number
  /** Rects of the tracked selectors that are on the page. */
  rects: Record<string, AnnotationRect>
}

/** Exposed by the guest script inside the previewed page. */
export type GuestMethods = {
  hitTest: (x: number, y: number) => Omit<AnnotationElement, 'id'> | null
  track: (selectors: string[]) => void
  reveal: (rect: AnnotationRect, selector?: string) => void
}

/** Exposed by the page that embeds the preview. */
export type HostMethods = {
  /** Called once per loaded document. */
  attach: () => void
  updateLayout: (layout: GuestLayout) => void
}
