import {
  autoUpdate,
  flip,
  offset,
  type Placement,
  shift,
  useFloating,
} from '@floating-ui/react-dom'
import { useMemo } from 'react'
import type { AnnotationRect } from './schema'

const PADDING = 8

/** Positions a floating element next to a rect given in canvas pixels. */
export function useAnnotationFloating({
  anchorRect,
  canvasElement,
  boundaryElement,
  placement,
}: {
  readonly anchorRect: AnnotationRect
  readonly canvasElement: HTMLElement | null
  readonly boundaryElement: HTMLElement | null
  readonly placement: Placement
}) {
  const { x, y, width, height } = anchorRect
  // A new reference object would restart autoUpdate on every render.
  const reference = useMemo(
    () => ({
      getBoundingClientRect: () => {
        const base = canvasElement?.getBoundingClientRect()
        return new DOMRect(
          (base?.left ?? 0) + x,
          (base?.top ?? 0) + y,
          width,
          height,
        )
      },
      contextElement: canvasElement ?? undefined,
    }),
    [x, y, width, height, canvasElement],
  )
  const { refs, floatingStyles } = useFloating({
    placement,
    whileElementsMounted: autoUpdate,
    elements: { reference },
    middleware: [
      offset(12),
      flip({
        fallbackPlacements: [
          'left-start',
          'bottom-start',
          'top-start',
          'bottom-end',
        ],
        boundary: boundaryElement ?? undefined,
        padding: PADDING,
      }),
      shift({
        boundary: boundaryElement ?? undefined,
        padding: PADDING,
        crossAxis: true,
      }),
    ],
  })
  return { setFloatingElement: refs.setFloating, floatingStyles }
}
