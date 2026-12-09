import { getStroke } from 'perfect-freehand'
import type {
  AnnotationPoint,
  AnnotationRect,
  AnnotationStroke,
  AnnotationThread,
} from './schema'

const VIEWPORT_MATCH_TOLERANCE_PX = 24

/** How the page is shown on the canvas: zoom, and scroll offset in page pixels. */
export interface PageView {
  readonly scale: number
  readonly scrollX: number
  readonly scrollY: number
}

// Regions and strokes are page-relative, so they only line up at the width they were drawn at.
export function isReflowedAtWidth(
  thread: AnnotationThread,
  width: number,
): boolean {
  return (
    (thread.marks.regions.length > 0 || thread.marks.strokes.length > 0) &&
    width > 0 &&
    Math.abs(thread.viewportWidth - width) > VIEWPORT_MATCH_TOLERANCE_PX
  )
}

export function rectFromPoints(
  start: AnnotationPoint,
  end: AnnotationPoint,
): AnnotationRect {
  const x = Math.min(start.x, end.x)
  const y = Math.min(start.y, end.y)
  return {
    x,
    y,
    width: Math.max(start.x, end.x) - x,
    height: Math.max(start.y, end.y) - y,
  }
}

export function scaleRect(rect: AnnotationRect, scale: number): AnnotationRect {
  return {
    x: rect.x * scale,
    y: rect.y * scale,
    width: rect.width * scale,
    height: rect.height * scale,
  }
}

export function pointInsideRect(
  point: { readonly x: number; readonly y: number },
  rect: AnnotationRect,
): boolean {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  )
}

export function rectsOverlapClosely(
  a: AnnotationRect,
  b: AnnotationRect,
): boolean {
  return (
    Math.abs(a.x - b.x) < 2 &&
    Math.abs(a.y - b.y) < 2 &&
    Math.abs(a.width - b.width) < 2 &&
    Math.abs(a.height - b.height) < 2
  )
}

export function unionRects(
  rects: readonly AnnotationRect[],
): AnnotationRect | null {
  const visible = rects.filter((rect) => rect.width > 0 && rect.height > 0)
  if (visible.length === 0) return null
  const minX = Math.min(...visible.map((rect) => rect.x))
  const minY = Math.min(...visible.map((rect) => rect.y))
  const maxX = Math.max(...visible.map((rect) => rect.x + rect.width))
  const maxY = Math.max(...visible.map((rect) => rect.y + rect.height))
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY }
}

export function toCanvasRect(
  rect: AnnotationRect,
  view: PageView,
): AnnotationRect {
  return {
    x: (rect.x - view.scrollX) * view.scale,
    y: (rect.y - view.scrollY) * view.scale,
    width: rect.width * view.scale,
    height: rect.height * view.scale,
  }
}

function toCanvasPoints(
  points: readonly AnnotationPoint[],
  view: PageView,
): [number, number][] {
  return points.map((point) => [
    (point.x - view.scrollX) * view.scale,
    (point.y - view.scrollY) * view.scale,
  ])
}

export function strokeCanvasBounds(
  stroke: AnnotationStroke,
  view: PageView,
): AnnotationRect {
  const points = toCanvasPoints(stroke.points, view)
  const padding = stroke.width + 4
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  const minX = Math.min(...xs) - padding
  const minY = Math.min(...ys) - padding
  return {
    x: minX,
    y: minY,
    width: Math.max(...xs) + padding - minX,
    height: Math.max(...ys) + padding - minY,
  }
}

export function strokeCanvasPath(
  points: readonly AnnotationPoint[],
  strokeWidth: number,
  view: PageView,
): string {
  if (points.length < 2) return ''
  const outline = getStroke(toCanvasPoints(points, view), {
    size: Math.max(3, strokeWidth * 1.4 * view.scale),
    thinning: 0.35,
    smoothing: 0.5,
    streamline: 0.5,
    simulatePressure: true,
  })
  const [first] = outline
  if (!first) return ''
  const curves = outline.map(([x, y], index) => {
    const [nextX, nextY] = outline[(index + 1) % outline.length] ?? first
    return `Q ${x.toFixed(1)} ${y.toFixed(1)} ${((x + nextX) / 2).toFixed(1)} ${((y + nextY) / 2).toFixed(1)}`
  })
  return `M ${first[0].toFixed(1)} ${first[1].toFixed(1)} ${curves.join(' ')} Z`
}
