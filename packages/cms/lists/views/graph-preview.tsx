import { ActionButton } from '@keystar/ui/button'
import { VStack } from '@keystar/ui/layout'
import { css, tokenSchema } from '@keystar/ui/style'
import { Text } from '@keystar/ui/typography'
import {
  type controller,
  Field as TextField,
} from '@keystone-6/core/fields/types/text/views'
import type { FieldProps } from '@keystone-6/core/types'
import { normalizeGraphicPreviewUrl, useGraphicPreviewSync } from './use-graphic-sync'

export function Field(props: FieldProps<typeof controller>) {
  const { iframeRef, loaded, currentUrl, loadPreview } = useGraphicPreviewSync(props)

  return (
    <VStack gap="regular">
      <fieldset className={css({ border: 0, margin: 0, padding: 0, minWidth: 0 })} onBlur={() => {
        const url = normalizeGraphicPreviewUrl(currentUrl, props.itemValue)
        if (url !== currentUrl && props.value.inner.kind === 'value') {
          props.onChange?.({ ...props.value, inner: { kind: 'value', value: url } })
        }
      }}>
        <TextField {...props} />
      </fieldset>
      <ActionButton
        alignSelf="start"
        isDisabled={!currentUrl}
        onPress={loadPreview}
        >
        Load preview
      </ActionButton>
      {loaded.url && (
        <>
          {!loaded.ready && <Text size="small">Waiting for graphic</Text>}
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
