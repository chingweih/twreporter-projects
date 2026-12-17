import type { controller as jsonController } from '@keystone-6/core/fields/types/json/views'
import type { controller as textController } from '@keystone-6/core/fields/types/text/views'
import type { FieldProps } from '@keystone-6/core/types'
import { deepEquals } from '@rjsf/utils'
import { atom, useStore } from 'jotai'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { z } from 'zod'
import {
  graphPublishedFilesSchema,
  graphSourcesValueSchema,
} from '../../lib/contracts/graph'
import { toPreviewSrc } from '../../lib/contracts/preview-proxy'
import { decodeJson, jsonObjectSchema } from '../../lib/json'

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
const schemaWriterAtom = atom<typeof configWriterAtom.init>(null)
export const previewUrlWriterAtom = atom<typeof configWriterAtom.init>(null)
const writers = {
  config: configWriterAtom,
  sources: sourcesWriterAtom,
  schema: schemaWriterAtom,
  previewUrl: previewUrlWriterAtom,
}

const messageSchema = z.union([
  z.object({
    type: z.literal(GraphicMessageType.Ready),
    schema: jsonObjectSchema.optional(),
  }),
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

// Publication URLs are derived only when loading; never persist them in previewUrl.
function normalizeGraphicPreviewUrl(
  value: string,
  itemValue: FieldProps<typeof textController>['itemValue'],
) {
  const url = URL.parse(value)
  if (!url || !['http:', 'https:'].includes(url.protocol)) return value
  url.searchParams.set('full', 'true')
  url.searchParams.set('edit', 'true')
  url.searchParams.set('singleStory', 'true')
  const publication = graphPublishedFilesSchema.safeParse(
    itemValue.publishedFiles,
  )
  if (!publication.success) return toPreviewSrc(url)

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
  return toPreviewSrc(url)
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
  return graphId
}

export function useGraphicPreviewSync({
  itemValue,
  value,
  onChange,
}: FieldProps<typeof textController>) {
  const graphId = useGraphicSync('previewUrl', {
    itemValue,
    onChange: onChange
      ? (url) => {
          onChange({
            ...value,
            inner: { kind: 'value', value: url },
          })
          loadPreview(url)
        }
      : undefined,
  })
  const [iframe, setIframe] = useState<HTMLIFrameElement | null>(null)
  const origin = iframe && URL.parse(iframe.src)?.origin
  const lastState = useRef('')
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
  const [loaded, setLoaded] = useState(() => ({
    url: savedUrl,
    revision: 0,
    ready: false,
  }))

  function loadPreview(url: string) {
    setLoaded((current) => ({
      url,
      revision: current.revision + 1,
      ready: false,
    }))
  }

  // Keystone resets field values without remounting the preview.
  if (currentUrl === savedUrl && loaded.url !== savedUrl) loadPreview(savedUrl)

  const sendState = useEffectEvent((origin: string) => {
    lastState.current = stateJson
    iframe?.contentWindow?.postMessage(
      { type: GraphicMessageType.Set, state },
      origin,
    )
  })

  function updateSchema(schema?: z.infer<typeof jsonObjectSchema>) {
    if (!schema) return
    const writer = store.get(schemaWriterAtom)
    if (writer?.graphId !== graphId) return
    const saved = decodeJson(
      String(itemValue.schema ?? ''),
      jsonObjectSchema,
      null,
    )
    if (!deepEquals(schema, saved))
      writer.onChange(JSON.stringify(schema, null, 2))
  }

  const receiveMessage = useEffectEvent((event: MessageEvent) => {
    if (event.origin !== origin || event.source !== iframe?.contentWindow)
      return
    const result = messageSchema.safeParse(event.data)
    if (!result.success) return
    const message = result.data

    if (message.type === GraphicMessageType.Ready) {
      updateSchema(message.schema)
      sendState(origin)
      setLoaded((current) => ({ ...current, ready: true }))
      return
    }

    if (!loaded.ready) return
    const writer = store.get(writers[message.field])
    if (writer?.graphId !== graphId) return
    const next = JSON.stringify(message.value)
    if (next === JSON.stringify(state[message.field])) return
    // The next Keystone render already represents this incoming update.
    lastState.current = JSON.stringify({
      ...state,
      [message.field]: message.value,
    })
    writer.onChange(next)
  })

  useEffect(() => {
    if (!loaded.url) return
    window.addEventListener('message', receiveMessage)
    return () => window.removeEventListener('message', receiveMessage)
  }, [loaded.url])

  useEffect(() => {
    if (!origin || !loaded.ready || stateJson === lastState.current) return
    sendState(origin)
  }, [origin, loaded.ready, stateJson])

  return {
    graphId,
    iframe,
    setIframe,
    loaded: {
      ...loaded,
      url: normalizeGraphicPreviewUrl(loaded.url, itemValue),
    },
    currentUrl,
    loadPreview: () => loadPreview(currentUrl),
  }
}
