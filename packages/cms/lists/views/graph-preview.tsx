import { ActionButton } from '@keystar/ui/button'
import { Icon } from '@keystar/ui/icon'
import { rotateCcwIcon } from '@keystar/ui/icon/icons/rotateCcwIcon'
import { VStack } from '@keystar/ui/layout'
import type { controller } from '@keystone-6/core/fields/types/text/views'
import type { FieldProps } from '@keystone-6/core/types'
import { useState } from 'react'
import { z } from 'zod'
import { CustomTextField } from './components/custom-text-field'
import { IframePreview } from './components/iframe-preview'
import {
  useGraphAnnotations,
  useGraphAnnotationUIState,
} from './use-graph-annotations'
import { useGraphicPreviewSync } from './use-graphic-sync'

export function Field(props: FieldProps<typeof controller>) {
  const graphId = z.string().catch('').parse(props.itemValue.id)
  const annotations = useGraphAnnotations(graphId)
  const {
    iframeElement,
    setIframeElement,
    isProxiedPreview,
    loaded,
    currentUrl,
    loadPreview,
  } = useGraphicPreviewSync(props, annotations.allowedProxyOrigins)
  const ui = useGraphAnnotationUIState(graphId)
  const [showUrlInput, setShowUrlInput] = useState(false)
  const urlVisible = !currentUrl || showUrlInput

  return (
    <VStack gap="small">
      {urlVisible && (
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
          annotation={{
            target: iframeElement,
            enabled: annotations.enabled,
            threads:
              ui.filter === 'open'
                ? annotations.openThreads
                : annotations.resolvedThreads,
            activeThreadId: ui.activeThreadId,
            onActiveThreadChange: ui.setActiveThreadId,
            hoveredThreadId: ui.hoveredThreadId,
            onHoveredThreadChange: ui.setHoveredThreadId,
            onCreateAnnotation: async (input) => {
              const createdId = await annotations.onCreateAnnotation(input)
              ui.setFilter('open')
              return createdId
            },
          }}
          isReady={loaded.ready}
          viewportWidth={ui.viewportOverride}
          onViewportWidthChange={ui.setViewportOverride}
          onMeasuredWidthChange={ui.setViewportWidth}
          onReload={loadPreview}
          canReload={Boolean(currentUrl)}
          showUrlInput={urlVisible}
          onToggleUrlInput={() => setShowUrlInput((current) => !current)}
          revision={loaded.revision}
          ref={setIframeElement}
          sandbox={
            isProxiedPreview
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
