import type { controller as jsonController } from '@keystone-6/core/fields/types/json/views'
import type { controller as textController } from '@keystone-6/core/fields/types/text/views'
import type { FieldProps } from '@keystone-6/core/types'
import { atom, useStore } from 'jotai'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { z } from 'zod'
import { defaultPreviewProxyOrigins } from '../../constants/components'
import {
  graphPublishedFilesSchema,
  graphSourcesValueSchema,
} from '../../lib/contracts/graph'
import { toPreviewProxyPath } from '../../lib/contracts/preview-proxy'
import { decodeJson, jsonObjectSchema } from '../../lib/json'

const PROXYABLE_PREVIEW_ORIGINS = new Set(defaultPreviewProxyOrigins)

export const GraphicMessageType = {
  Set: 'graphic:set',
  Ready: 'graphic:ready',
  Update: 'graphic:update',
} as const

const configWriterAtom = atom<{
  graphId: string
  onChange: NonNullable<FieldProps<typeof jsonController>['onChange']>
} | null>(null)
const sourcesWriterAtom = atom<typeof configWriterAtom.init>(null)
export const schemaWriterAtom = atom<typeof configWriterAtom.init>(null)
export const previewUrlWriterAtom = atom<typeof configWriterAtom.init>(null)
const writers = {
  config: configWriterAtom,
  sources: sourcesWriterAtom,
  schema: schemaWriterAtom,
  previewUrl: previewUrlWriterAtom,
}

const messageSchema = z.union([
  z.object({ type: z.literal(GraphicMessageType.Ready) }),
  z.object({
    type: z.literal(GraphicMessageType.Update),
    field: z.literal('config'),
    value: jsonObjectSchema,
  }),
  z.object({
    type: z.literal(GraphicMessageType.Update),
    field: z.literal('sources'),
    value: graphSourcesValueSchema,
  }),
])

function toSameOriginPreviewUrl(
  url: URL,
  allowedOrigins: ReadonlySet<string>,
): string {
  return typeof window !== 'undefined' &&
    url.origin !== window.location.origin &&
    allowedOrigins.has(url.origin)
    ? toPreviewProxyPath(url)
    : url.href
}

// Publication URLs are derived only when loading; never persist them in previewUrl.
function normalizeGraphicPreviewUrl(
  value: string,
  itemValue: FieldProps<typeof textController>['itemValue'],
  allowedOrigins: ReadonlySet<string>,
) {
  const url = URL.parse(value)
  if (!url || !['http:', 'https:'].includes(url.protocol)) return value
  url.searchParams.set('full', 'true')
  url.searchParams.set('edit', 'true')
  url.searchParams.set('singleStory', 'true')
  const publication = graphPublishedFilesSchema.safeParse(
    itemValue.publishedFiles,
  )
  if (!publication.success) return toSameOriginPreviewUrl(url, allowedOrigins)

  const defaults = {
    src: publication.data.sources[0]?.url,
    config: publication.data.config,
    sources: JSON.stringify(
      Object.fromEntries(
        publication.data.sources
          .filter(
            ({ name }) => name.startsWith('source-') && name.endsWith('.csv'),
          )
          .map(({ name, url }) => [name.slice(7, -4), url]),
      ),
    ),
  }
  const args = url.searchParams.get('args')?.split(';').filter(Boolean) ?? []
  for (const field of ['src', 'config', 'sources'] as const) {
    const publishedUrl = defaults[field]
    if (!url.searchParams.has(field) && publishedUrl) {
      url.searchParams.set(field, publishedUrl)
    }
    if (
      url.searchParams.has(field) &&
      !args.some((arg) => arg.startsWith(`${field}:`))
    ) {
      args.push(`${field}:${field === 'sources' ? 'urls' : 'url'}`)
    }
  }
  if (args.length) url.searchParams.set('args', args.join(';'))
  return toSameOriginPreviewUrl(url, allowedOrigins)
}

export function useGraphicSync(
  field: keyof typeof writers,
  {
    itemValue,
    onChange,
  }: Pick<FieldProps<typeof jsonController>, 'itemValue' | 'onChange'>,
) {
  const graphId = z.string().catch('').parse(itemValue.id)
  const store = useStore()
  const writerAtom = writers[field]

  useEffect(() => {
    if (!graphId || !onChange) return
    const writer = { graphId, onChange }
    store.set(writerAtom, writer)
    return () =>
      store.set(writerAtom, (current) => (current === writer ? null : current))
  }, [graphId, onChange, store, writerAtom])
}

export function useGraphicPreviewSync(
  { itemValue, value, onChange }: FieldProps<typeof textController>,
  allowedProxyOrigins?: readonly string[],
) {
  useGraphicSync('previewUrl', {
    itemValue,
    onChange: onChange
      ? (url) =>
          onChange({
            ...value,
            inner: { kind: 'value', value: url },
          })
      : undefined,
  })
  const [iframeElement, setIframeElement] = useState<HTMLIFrameElement | null>(
    null,
  )
  const lastState = useRef('')
  const graphId = z.string().catch('').parse(itemValue.id)
  const store = useStore()
  const configValue = String(itemValue.config ?? '')
  const sourcesValue = String(itemValue.sources ?? '')
  const state = useMemo(
    () => ({
      config: decodeJson(configValue, jsonObjectSchema, {}),
      sources: decodeJson(sourcesValue, graphSourcesValueSchema, []),
    }),
    [configValue, sourcesValue],
  )
  const stateJson = JSON.stringify(state)
  const currentUrl =
    value.inner.kind === 'value' ? value.inner.value : value.inner.prev
  const savedUrl =
    value.kind === 'update'
      ? value.initial.kind === 'value'
        ? value.initial.value
        : value.initial.prev
      : currentUrl
  const allowedOrigins = useMemo(
    () =>
      allowedProxyOrigins
        ? new Set(allowedProxyOrigins)
        : PROXYABLE_PREVIEW_ORIGINS,
    [allowedProxyOrigins],
  )
  const [loaded, setLoaded] = useState<{
    sourceUrl: string
    revision: number
    readyUrl: string | null
  }>(() => ({
    sourceUrl: savedUrl,
    revision: 0,
    readyUrl: null,
  }))
  const effectiveUrl = normalizeGraphicPreviewUrl(
    loaded.sourceUrl,
    itemValue,
    allowedOrigins,
  )
  const ready = effectiveUrl.length > 0 && loaded.readyUrl === effectiveUrl
  const isProxiedPreview = effectiveUrl.startsWith('/preview-proxy/')
  const postTargetOrigin = isProxiedPreview
    ? '*'
    : effectiveUrl && typeof window !== 'undefined'
      ? new URL(effectiveUrl, window.location.href).origin
      : ''
  const expectedEventOrigin = isProxiedPreview ? 'null' : postTargetOrigin

  const applyIncomingGraphicUpdate = (
    message: Extract<z.infer<typeof messageSchema>, { field: string }>,
  ) => {
    const writer = store.get(writers[message.field])
    if (writer?.graphId !== graphId) return
    const next = JSON.stringify(message.value, null, 2)
    if (JSON.stringify(message.value) === JSON.stringify(state[message.field]))
      return
    // The next Keystone render already represents this incoming update.
    lastState.current = JSON.stringify({
      ...state,
      [message.field]: message.value,
    })
    writer.onChange(next)
  }

  const receiveMessage = useEffectEvent((event: MessageEvent) => {
    if (
      event.origin !== expectedEventOrigin ||
      event.source !== iframeElement?.contentWindow
    ) {
      return
    }
    const result = messageSchema.safeParse(event.data)
    if (!result.success) return
    const message = result.data

    if (message.type === GraphicMessageType.Ready) {
      lastState.current = stateJson
      iframeElement?.contentWindow?.postMessage(
        { type: GraphicMessageType.Set, state },
        postTargetOrigin,
      )
      setLoaded((current) => ({ ...current, readyUrl: effectiveUrl }))
      return
    }

    if (!ready) return
    applyIncomingGraphicUpdate(message)
  })

  useEffect(() => {
    if (!effectiveUrl) return
    window.addEventListener('message', receiveMessage)
    return () => window.removeEventListener('message', receiveMessage)
  }, [effectiveUrl])

  useEffect(() => {
    if (!effectiveUrl || !ready || stateJson === lastState.current) return
    lastState.current = stateJson
    iframeElement?.contentWindow?.postMessage(
      { type: GraphicMessageType.Set, state },
      postTargetOrigin,
    )
  }, [effectiveUrl, ready, iframeElement, postTargetOrigin, state, stateJson])

  return {
    iframeElement,
    setIframeElement,
    isProxiedPreview,
    loaded: {
      url: effectiveUrl,
      revision: loaded.revision,
      ready,
    },
    currentUrl,
    loadPreview: () =>
      setLoaded((current) => ({
        sourceUrl: currentUrl,
        revision: current.revision + 1,
        readyUrl: null,
      })),
  }
}
