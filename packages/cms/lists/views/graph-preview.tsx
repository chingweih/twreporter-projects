import { ActionButton } from '@keystar/ui/button'
import { VStack } from '@keystar/ui/layout'
import { css, tokenSchema } from '@keystar/ui/style'
import { Text } from '@keystar/ui/typography'
import {
  Field as TextField,
  type controller,
} from '@keystone-6/core/fields/types/text/views'
import type { FieldProps } from '@keystone-6/core/types'
import { useAtomValue } from 'jotai'
import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { graphSourcesValueSchema } from '../../lib/contracts/graph'
import { decodeJson, jsonObjectSchema } from '../../lib/json'
import { configWriterAtom, sourcesWriterAtom } from './graph-preview-bridge'

const messageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('graphic:ready') }),
  z.object({
    type: z.literal('graphic:update'),
    field: z.literal('config'),
    value: jsonObjectSchema,
  }),
  z.object({
    type: z.literal('graphic:update'),
    field: z.literal('sources'),
    value: graphSourcesValueSchema,
  }),
])

export function Field(props: FieldProps<typeof controller>) {
  const { itemValue, value } = props
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const readyRef = useRef(false)
  const graphId = z.string().catch('').parse(itemValue.id)
  const configValue = String(itemValue.config ?? '')
  const sourcesValue = String(itemValue.sources ?? '')
  const config = decodeJson(configValue, jsonObjectSchema, {})
  const sources = decodeJson(sourcesValue, graphSourcesValueSchema, [])
  const configWriter = useAtomValue(configWriterAtom)
  const sourcesWriter = useAtomValue(sourcesWriterAtom)
  const stateRef = useRef({ config, sources })
  const writersRef = useRef({ configWriter, graphId, sourcesWriter })
  stateRef.current = { config, sources }
  writersRef.current = { configWriter, graphId, sourcesWriter }
  const currentUrl =
    value.inner.kind === 'value' ? value.inner.value : value.inner.prev
  const savedUrl =
    value.kind === 'update'
      ? value.initial.kind === 'value'
        ? value.initial.value
        : value.initial.prev
      : currentUrl
  const [loaded, setLoaded] = useState({ url: savedUrl, revision: 0 })
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    if (!loaded.url) return
    readyRef.current = false
    setIsReady(false)
    const editorOrigin = new URL(loaded.url, window.location.href).origin
    const receiveMessage = (event: MessageEvent) => {
      if (
        event.origin !== editorOrigin ||
        event.source !== iframeRef.current?.contentWindow
      ) {
        return
      }

      const result = messageSchema.safeParse(event.data)
      if (!result.success) return
      const message = result.data

      if (message.type === 'graphic:ready') {
        readyRef.current = true
        setIsReady(true)
        iframeRef.current?.contentWindow?.postMessage(
          { type: 'graphic:set', state: stateRef.current },
          editorOrigin,
        )
        return
      }

      if (!readyRef.current) return
      const { configWriter, graphId, sourcesWriter } = writersRef.current
      if (
        message.field === 'config' &&
        configWriter?.graphId === graphId
      ) {
        configWriter.onChange(JSON.stringify(message.value))
      }
      if (
        message.field === 'sources' &&
        sourcesWriter?.graphId === graphId
      ) {
        sourcesWriter.onChange(JSON.stringify(message.value))
      }
    }

    window.addEventListener('message', receiveMessage)
    return () => window.removeEventListener('message', receiveMessage)
  }, [loaded])

  useEffect(() => {
    if (!loaded.url || !readyRef.current) return
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'graphic:set', state: { config, sources } },
      new URL(loaded.url, window.location.href).origin,
    )
  }, [configValue, loaded.url, sourcesValue])

  return (
    <VStack gap="regular">
      <TextField {...props} />
      <ActionButton
        alignSelf="start"
        isDisabled={!currentUrl}
        onPress={() => {
          readyRef.current = false
          setIsReady(false)
          setLoaded(({ revision }) => ({
            url: currentUrl,
            revision: revision + 1,
          }))
        }}
      >
        Load preview
      </ActionButton>
      {loaded.url && (
        <>
          {!isReady && <Text size="small">Waiting for graphic</Text>}
          <iframe
            key={loaded.revision}
            ref={iframeRef}
            className={css({
              border: `${tokenSchema.size.border.regular} solid ${tokenSchema.color.alias.borderIdle}`,
              borderRadius: tokenSchema.size.radius.regular,
              boxSizing: 'border-box',
              height: '70vh',
              width: '100%',
            })}
            sandbox="allow-scripts allow-same-origin"
            src={loaded.url}
            title="Graphic preview"
          />
        </>
      )}
    </VStack>
  )
}
