import { Item, Picker } from '@keystar/ui/picker'
import type { controller } from '@keystone-6/core/fields/types/virtual/views'
import type { FieldProps } from '@keystone-6/core/types'
import { useAtomValue, useStore } from 'jotai'
import { useEffect, useRef, useState } from 'react'
import { graphComponents } from '../../constants/components'
import { jsonObjectSchema } from '../../lib/json'
import { previewUrlWriterAtom, schemaWriterAtom } from './use-graphic-sync'

export function Field({ field, itemValue }: FieldProps<typeof controller>) {
  const schemaWriter = useAtomValue(schemaWriterAtom)
  const previewUrlWriter = useAtomValue(previewUrlWriterAtom)
  const store = useStore()
  const request = useRef<AbortController | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => () => request.current?.abort(), [])

  return (
    <Picker
      label={field.label}
      value={null}
      items={graphComponents}
      isDisabled={
        !schemaWriter ||
        !previewUrlWriter ||
        schemaWriter.graphId !== itemValue.id ||
        previewUrlWriter.graphId !== itemValue.id ||
        isLoading
      }
      isLoading={isLoading}
      errorMessage={error || undefined}
      width="100%"
      onChange={async (key) => {
        const component = graphComponents.find(({ name }) => name === key)
        if (!component) return
        request.current?.abort()
        const controller = new AbortController()
        request.current = controller
        setIsLoading(true)
        setError('')
        try {
          const response = await fetch(component.schemaUrl, {
            signal: controller.signal,
          })
          if (!response.ok) throw new Error(`HTTP ${response.status}`)
          const schema = jsonObjectSchema.parse(await response.json())
          const currentSchemaWriter = store.get(schemaWriterAtom)
          const currentPreviewUrlWriter = store.get(previewUrlWriterAtom)
          if (
            controller.signal.aborted ||
            !currentSchemaWriter ||
            !currentPreviewUrlWriter ||
            currentSchemaWriter.graphId !== itemValue.id ||
            currentPreviewUrlWriter.graphId !== itemValue.id
          )
            return
          currentSchemaWriter.onChange(JSON.stringify(schema, null, 2))
          currentPreviewUrlWriter.onChange(component.previewUrl)
        } catch {
          if (!controller.signal.aborted)
            setError('無法載入元件 Schema，請重試。')
        } finally {
          if (!controller.signal.aborted) setIsLoading(false)
        }
      }}
    >
      {(component) => <Item key={component.name}>{component.name}</Item>}
    </Picker>
  )
}
