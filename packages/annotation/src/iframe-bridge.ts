import type { AnnotationRect } from './schema'

export const ANNOTATION_BRIDGE_CHANNEL = '@data-reporter/annotation'

export type BridgeMetrics = {
  scrollX: number
  scrollY: number
  scrollWidth: number
  scrollHeight: number
}

export type BridgeTarget = {
  selector: string
  label: string
  rect: AnnotationRect
}

export type BridgeScrollRequest = {
  selector?: string
  x?: number
  y?: number
}

/** Exposed by the guest script inside the previewed page. */
export type GuestMethods = {
  hitTest: (x: number, y: number) => BridgeTarget | null
  /** Sets the selectors whose rects every later `layout` call carries. */
  track: (selectors: string[]) => void
  scrollTo: (request: BridgeScrollRequest) => void
}

/** Exposed by the host page that embeds the preview. */
export type HostMethods = {
  /** Called once per guest document. */
  attach: () => void
  layout: (
    metrics: BridgeMetrics,
    rects: Record<string, AnnotationRect | null>,
  ) => void
  userInput: () => void
}
