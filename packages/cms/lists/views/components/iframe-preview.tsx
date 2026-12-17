import { ActionButton } from '@keystar/ui/button'
import { Icon } from '@keystar/ui/icon'
import { minusIcon } from '@keystar/ui/icon/icons/minusIcon'
import { plusIcon } from '@keystar/ui/icon/icons/plusIcon'
import { Flex, VStack } from '@keystar/ui/layout'
import { css, tokenSchema } from '@keystar/ui/style'
import { Text } from '@keystar/ui/typography'
import { type ComponentProps, useEffect, useRef, useState } from 'react'

export function IframePreview({
  revision,
  ...props
}: ComponentProps<'iframe'> & { revision?: number }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [containerWidth, setContainerWidth] = useState(0)
  const [viewportWidth, setViewportWidth] = useState<number>()
  const width = viewportWidth ?? containerWidth
  const height = 768
  const [zoom, setZoom] = useState(100)
  const scale = zoom / 100

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setContainerWidth(Math.round(entry.contentRect.width))
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  return (
    <VStack gap="regular" minWidth={0}>
      <Flex gap="small" alignItems="center" minWidth={0}>
        <input
          type="range"
          aria-label="Viewport width"
          aria-valuetext={width ? `${width}px` : '100%'}
          min={320}
          max={3840}
          value={width || 320}
          disabled={!width}
          onChange={(event) =>
            setViewportWidth(event.currentTarget.valueAsNumber)
          }
          style={{
            flex: 1,
            minWidth: 0,
            margin: 0,
            accentColor: tokenSchema.color.background.accentEmphasis,
          }}
        />
        <Text
          size="small"
          UNSAFE_style={{
            minWidth: '7ch',
            whiteSpace: 'nowrap',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {width ? `${width}px` : '100%'}
        </Text>
        <ActionButton
          aria-label="Zoom out"
          isDisabled={zoom === 25}
          onPress={() => setZoom(zoom - 25)}
        >
          <Icon src={minusIcon} />
        </ActionButton>
        <Text
          size="small"
          UNSAFE_style={{
            minWidth: '4ch',
            textAlign: 'center',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {zoom}%
        </Text>
        <ActionButton
          aria-label="Zoom in"
          isDisabled={zoom === 100}
          onPress={() => setZoom(zoom + 25)}
        >
          <Icon src={plusIcon} />
        </ActionButton>
      </Flex>
      <div
        ref={containerRef}
        className={css({
          overflow: 'auto',
          maxHeight: '70vh',
          minWidth: 0,
          border: `1px solid ${tokenSchema.color.alias.borderIdle}`,
          borderRadius: tokenSchema.size.radius.regular,
        })}
      >
        <div
          style={{
            width: viewportWidth === undefined ? `${zoom}%` : width * scale,
            height: height * scale,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <iframe
            {...props}
            key={revision}
            style={{
              ...props.style,
              position: 'absolute',
              top: 0,
              left: 0,
              width: width || '100%',
              height,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              boxSizing: 'border-box',
              border: 0,
            }}
          />
        </div>
      </div>
    </VStack>
  )
}
