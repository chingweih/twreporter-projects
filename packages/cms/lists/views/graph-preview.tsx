import { ActionButton } from '@keystar/ui/button'
import { Icon } from '@keystar/ui/icon'
import { arrowRightIcon } from '@keystar/ui/icon/icons/arrowRightIcon'
import { link2Icon } from '@keystar/ui/icon/icons/link2Icon'
import { VStack } from '@keystar/ui/layout'
import type { controller } from '@keystone-6/core/fields/types/text/views'
import type { FieldProps } from '@keystone-6/core/types'
import { useState } from 'react'
import { PREVIEW_PROXY_PATH } from '../../lib/contracts/preview-proxy'
import { CustomTextField } from './components/custom-text-field'
import { IconButton } from './components/icon-button'
import { IframePreview } from './components/iframe-preview'
import { useGraphicPreviewSync } from './use-graphic-sync'

export function Field(props: FieldProps<typeof controller>) {
  const { graphId, iframe, setIframe, loaded, currentUrl, loadPreview } =
    useGraphicPreviewSync(props)
  const [isEditingUrl, setIsEditingUrl] = useState(false)
  const isUrlVisible = !loaded.url || isEditingUrl
  const loadCurrentUrl = () => {
    loadPreview()
    setIsEditingUrl(false)
  }
  return (
    <VStack gap="small">
      {isUrlVisible && (
        <CustomTextField
          {...props}
          autoFocus={isEditingUrl || props.autoFocus}
          onKeyDown={(event) => {
            if (
              event.nativeEvent.isComposing ||
              event.nativeEvent.keyCode === 229
            )
              return
            if (event.key === 'Enter') {
              event.preventDefault()
              if (currentUrl) loadCurrentUrl()
            } else if (event.key === 'Escape' && loaded.url) {
              event.preventDefault()
              setIsEditingUrl(false)
            }
          }}
          endElement={
            <ActionButton
              aria-label="載入預覽"
              isDisabled={!currentUrl}
              onPress={loadCurrentUrl}
              prominence="low"
            >
              <Icon src={arrowRightIcon} />
            </ActionButton>
          }
        />
      )}

      {loaded.url && (
        <IframePreview
          key={graphId}
          graphId={graphId}
          iframe={iframe}
          ref={setIframe}
          revision={loaded.revision}
          isReady={loaded.ready}
          onReload={currentUrl ? loadCurrentUrl : undefined}
          toolbarActions={
            <IconButton
              label={isUrlVisible ? '隱藏預覽網址' : '編輯預覽網址'}
              icon={link2Icon}
              isSelected={isUrlVisible}
              onPress={() => setIsEditingUrl(!isEditingUrl)}
            />
          }
          sandbox={
            loaded.url.startsWith(PREVIEW_PROXY_PATH)
              ? 'allow-scripts'
              : 'allow-scripts allow-same-origin'
          }
          allow="clipboard-write; loopback-network"
          src={loaded.url}
          title="圖表預覽"
        />
      )}
    </VStack>
  )
}
