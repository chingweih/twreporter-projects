import { ActionButton } from '@keystar/ui/button'
import { Icon } from '@keystar/ui/icon'
import { link2Icon } from '@keystar/ui/icon/icons/link2Icon'
import { rotateCcwIcon } from '@keystar/ui/icon/icons/rotateCcwIcon'
import { VStack } from '@keystar/ui/layout'
import type { controller } from '@keystone-6/core/fields/types/text/views'
import type { FieldProps } from '@keystone-6/core/types'
import { useState } from 'react'
import { z } from 'zod'
import { PREVIEW_PROXY_PATH } from '../../lib/contracts/preview-proxy'
import { CustomTextField } from './components/custom-text-field'
import { IframePreview } from './components/iframe-preview'
import { ToolbarButton } from './components/preview-toolbar'
import { useGraphicPreviewSync } from './use-graphic-sync'

export function Field(props: FieldProps<typeof controller>) {
  const { iframe, setIframe, loaded, currentUrl, loadPreview } =
    useGraphicPreviewSync(props)
  const [isEditingUrl, setIsEditingUrl] = useState(false)
  const isUrlVisible = !currentUrl || isEditingUrl
  return (
    <VStack gap="small">
      {isUrlVisible && (
        <CustomTextField
          {...props}
          endElement={
            <ActionButton
              aria-label="重新載入預覽"
              isDisabled={!currentUrl}
              onPress={loadPreview}
              prominence="low"
            >
              <Icon src={rotateCcwIcon} />
            </ActionButton>
          }
        />
      )}

      {loaded.url && (
        <IframePreview
          graphId={z.string().catch('').parse(props.itemValue.id)}
          iframe={iframe}
          ref={setIframe}
          revision={loaded.revision}
          isReady={loaded.ready}
          toolbarActions={
            <>
              <ToolbarButton
                label={isUrlVisible ? '隱藏預覽網址' : '編輯預覽網址'}
                icon={link2Icon}
                isSelected={isUrlVisible}
                onPress={() => setIsEditingUrl(!isEditingUrl)}
              />
              <ToolbarButton
                label="重新載入預覽"
                icon={rotateCcwIcon}
                isDisabled={!currentUrl}
                onPress={loadPreview}
              />
            </>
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
