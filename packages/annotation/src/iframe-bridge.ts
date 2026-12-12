import { connect, type RemoteProxy, WindowMessenger } from 'penpal'
import { useEffect, useState } from 'react'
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

const initialLayout: GuestLayout = { scrollX: 0, scrollY: 0, rects: {} }

export function useIframeBridge(
  iframe: HTMLIFrameElement | null,
  selectors: readonly string[],
  elements: readonly AnnotationElement[],
) {
  const [guest, setGuest] = useState<RemoteProxy<GuestMethods> | null>(null)
  const [documentVersion, setDocumentVersion] = useState(0)
  const [layout, setLayout] = useState(initialLayout)

  useEffect(() => {
    if (!iframe?.contentWindow) return
    const connection = connect<GuestMethods>({
      messenger: new WindowMessenger({
        remoteWindow: iframe.contentWindow,
        // Penpal needs '*' for an opaque origin. It still checks the window.
        allowedOrigins: ['*'],
      }),
      methods: {
        attach: () => {
          setLayout(initialLayout)
          setDocumentVersion((version) => version + 1)
        },
        updateLayout: setLayout,
      } satisfies HostMethods,
    })
    connection.promise.then(setGuest, () => {})
    return () => {
      connection.destroy()
      setGuest(null)
      setDocumentVersion(0)
    }
  }, [iframe])

  useEffect(() => {
    if (!guest || !documentVersion) return
    const tracked = [...selectors, ...elements.map(({ selector }) => selector)]
    // A closed Penpal connection can throw synchronously during Fast Refresh.
    Promise.resolve()
      .then(() => guest.track(tracked))
      .catch(() => {})
  }, [guest, documentVersion, selectors, elements])

  return { guest, documentVersion, layout }
}
