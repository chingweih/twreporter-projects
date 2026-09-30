import { ActionButton } from '@keystar/ui/button'
import { Icon } from '@keystar/ui/icon'
import { rotateCcwIcon } from '@keystar/ui/icon/icons/rotateCcwIcon'
import { VStack } from '@keystar/ui/layout'
import { Text } from '@keystar/ui/typography'
import type { controller } from '@keystone-6/core/fields/types/text/views'
import type { FieldProps } from '@keystone-6/core/types'
import { CustomTextField } from './components/custom-text-field'
import { IframePreview } from './components/iframe-preview'
import { useGraphicPreviewSync } from './use-graphic-sync'

export function Field(props: FieldProps<typeof controller>) {
  const { iframeRef, loaded, currentUrl, loadPreview } =
    useGraphicPreviewSync(props)
  console.log({ loaded })
  return (
    <VStack gap="regular">
      <CustomTextField
        {...props}
        endElement={
          <ActionButton
            aria-label="Reload preview"
            isDisabled={!currentUrl}
            onPress={loadPreview}
            prominence="low"
          >
            <Icon src={rotateCcwIcon} />
          </ActionButton>
        }
      />

      {loaded.url && (
        <>
          {!loaded.ready && <Text size="small">Waiting for graphic</Text>}
          <IframePreview
            revision={loaded.revision}
            ref={iframeRef}
            sandbox="allow-scripts allow-same-origin"
            allow="clipboard-write; loopback-network"
            src={loaded.url}
            title="Graphic preview"
          />
        </>
      )}
    </VStack>
  )
}
