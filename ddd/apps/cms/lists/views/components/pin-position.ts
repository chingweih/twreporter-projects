import type { AnnotationRect } from '@data-reporter/annotation/schema'

const RADIUS = 11
const OFFSET = RADIUS + 4
const SPAN = RADIUS * 2 + 4

/** The canvas edge that hides the center of the rect, as an arrow. */
export function offscreenArrow(
  { x, y, width, height }: AnnotationRect,
  canvas: { width: number; height: number },
) {
  if (x + width / 2 < 0) return '←'
  if (x + width / 2 > canvas.width) return '→'
  if (y + height / 2 < 0) return '↑'
  return y + height / 2 > canvas.height ? '↓' : null
}

/** Puts a pin next to the marks without covering them, clamped to the canvas. */
export function pinPosition(
  rect: AnnotationRect,
  canvas: { width: number; height: number },
  isListItem: boolean,
) {
  const { x, y, width, height } = rect
  const arrow = offscreenArrow(rect, canvas)
  const centerX = x + width / 2
  const centerY = y + height / 2
  const firstLineY = Math.min(y + RADIUS, centerY)

  // The first candidate that fits wins.
  const fitsLeft = x >= SPAN
  const candidates: [fits: boolean, left: number, top: number][] = [
    [arrow !== null, centerX, firstLineY],
    // Inside a tall bar.
    [height >= 72 && width >= 14 && width < 160, centerX, y + OFFSET],
    // Inside a full-width region.
    [
      height >= 64 && width > canvas.width - SPAN * 2,
      x + width - OFFSET,
      y + OFFSET,
    ],
    [isListItem && fitsLeft, x - OFFSET, centerY],
    [x + width + SPAN <= canvas.width, x + width + OFFSET, firstLineY],
    // Inside a wide table cell.
    [width >= 96 && height <= 48, x + RADIUS + 6, centerY],
    [fitsLeft, x - OFFSET, firstLineY],
  ]
  const [, left, top] = candidates.find(([fits]) => fits) ?? [
    true,
    x + width - RADIUS,
    y + height + OFFSET,
  ]

  const clamp = (value: number, padding: number, size: number) =>
    Math.min(Math.max(padding, value), Math.max(padding, size - padding))
  return {
    arrow,
    left: clamp(left, arrow === '←' || arrow === '→' ? 24 : 13, canvas.width),
    top: clamp(top, 13, canvas.height),
  }
}
