<script lang="ts">
  import {
    sampleImage,
    type ImageMask,
  } from '@lab-reporter/ddd-shared/utils/text/image-wrap.ts'
  import { breakpoints } from '@lab-reporter/ddd-shared/utils/browser/media-query.ts'
  import { SvelteMap } from 'svelte/reactivity'
  import Controls from './Controls.svelte'
  import StageText from './StageText.svelte'
  import type { PhotoWallConfig } from './types.ts'

  const {
    config,
    editable,
    onheightchange,
  }: {
    config: PhotoWallConfig
    editable: boolean
    onheightchange: (
      field: 'desktopHeight' | 'mobileHeight',
      value: number,
    ) => void
  } = $props()

  let stageWidth = $state(0)
  let selected = $state(0)
  const mobile = $derived(stageWidth < breakpoints.tablet)
  const stageHeight = $derived(
    mobile
      ? (config.mobileHeight ?? config.desktopHeight)
      : config.desktopHeight,
  )
  const masks = new SvelteMap<string, ImageMask & { aspectRatio: number }>()
  const items = $derived([...config.images, ...config.texts])
  const layers = $derived(
    items.map((item) => {
      const position = mobile ? (item.mobile ?? item.desktop) : item.desktop
      const mask = 'src' in item ? masks.get(item.src) : undefined
      const box = {
        x: (position.x * stageWidth) / 100,
        y: position.y,
        width:
          'height' in position
            ? position.height * (mask?.aspectRatio ?? 0)
            : (position.width * stageWidth) / 100,
      }
      return { item, position, box, mask }
    }),
  )
  const obstacles = $derived(
    layers.flatMap(({ box, mask }) => (mask ? [{ ...box, mask }] : [])),
  )

  const elements: HTMLElement[] = []
</script>

{#if editable}
  <div class="toolbar">
    <label>
      {mobile ? '手機' : '桌機'}高度
      <input
        type="number"
        min="1"
        value={stageHeight}
        onchange={(event) => {
          const input = event.currentTarget
          if (input.valueAsNumber > 0)
            onheightchange(
              mobile ? 'mobileHeight' : 'desktopHeight',
              input.valueAsNumber,
            )
          else input.value = String(stageHeight)
        }}
      /> px
    </label>
    <select
      aria-label="選取圖片或文字"
      value={selected}
      onchange={(event) => {
        selected = event.currentTarget.selectedIndex
        elements[selected]?.scrollIntoView({ block: 'center' })
      }}
    >
      {#each items as item, i (i)}
        <option value={i}>
          {'src' in item
            ? `圖片 ${i + 1}　${item.alt || item.src.split('/').at(-1)}`
            : `文字 ${i - config.images.length + 1}　${item.content.slice(0, 16)}`}
        </option>
      {/each}
    </select>
    {#if mobile}
      <button
        type="button"
        disabled={!items[selected]?.mobile}
        onclick={() => delete items[selected].mobile}
      >
        沿用桌機位置
      </button>
    {/if}
    <small
      >拖曳右下角或按住 Shift 拖曳。上下調整圖片高度，左右調整文字寬度。</small
    >
  </div>
{/if}

<div
  class="stage"
  class:editable
  bind:clientWidth={stageWidth}
  style:height="{stageHeight}px"
  style:--texture={config.background
    ? `url("${config.background}")`
    : undefined}
>
  {#if stageWidth}
    {#each layers as { item, position, box }, i (i)}
      <div
        class="layer"
        class:photo={'src' in item}
        class:active={editable && i === selected}
        bind:this={elements[i]}
        style:left="{box.x}px"
        style:top="{box.y}px"
        style:width="{box.width}px"
        style:--wave-x={position.x / 100}
      >
        {#if 'src' in item}
          <img
            crossorigin="anonymous"
            src={item.src}
            alt={item.alt ?? ''}
            draggable="false"
            onload={(event) => {
              const image = event.currentTarget
              if (image instanceof HTMLImageElement)
                masks.set(item.src, {
                  ...sampleImage(image),
                  aspectRatio: image.naturalWidth / image.naturalHeight,
                })
            }}
            onerror={(event) => {
              const image = event.currentTarget
              if (image instanceof HTMLImageElement && image.crossOrigin) {
                image.removeAttribute('crossorigin')
                image.src = image.src
              }
            }}
          />
        {:else}
          <StageText
            block={item}
            {mobile}
            {box}
            {obstacles}
            {stageWidth}
            {stageHeight}
            {editable}
          />
        {/if}
        {#if editable}
          <Controls
            {position}
            {stageWidth}
            handleInset={Math.max(0, box.x + box.width - stageWidth)}
            label={'src' in item ? item.alt || `圖片 ${i + 1}` : item.content}
            active={selected === i}
            onselect={() => (selected = i)}
            onchange={(next) => {
              if (mobile) item.mobile = next
              else item.desktop = next
            }}
          />
        {/if}
      </div>
    {/each}
  {/if}
</div>

<style>
  .stage {
    position: relative;
    width: 100vw;
    margin-inline: calc(50% - 50vw);
    overflow: clip;
    clip-path: inset(0);

    &.editable {
      width: 100%;
      margin-inline: 0;
    }

    &::before {
      content: '';
      position: fixed;
      z-index: -1;
      pointer-events: none;
      width: 100vh;
      height: 100vw;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%) rotate(-90deg);
      background:
        var(--texture, none) center / cover,
        linear-gradient(to left, #08192d, #000812);
      background-blend-mode: overlay;
    }
  }

  .layer {
    position: absolute;

    &.active {
      z-index: 1;
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    .stage:not(.editable) .layer {
      --period: 6s;
      --amplitude: clamp(1.5px, 0.2vw, 3px);
      animation: wave var(--period) ease-in-out infinite;
      animation-delay: calc((var(--wave-x) - 1) * var(--period));

      &.photo {
        --amplitude: clamp(3px, 0.45vw, 8px);
      }
    }
  }

  @keyframes wave {
    0%,
    100% {
      translate: 0 calc(-1 * var(--amplitude));
    }

    50% {
      translate: 0 var(--amplitude);
    }
  }

  img {
    display: block;
    width: 100%;
    height: auto;
  }

  .toolbar {
    position: sticky;
    top: 0;
    z-index: 2;
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    padding: 8px;
    background: white;
    color: var(--neutral-gray-800);
    font-size: 14px;
  }

  input,
  button,
  select {
    padding: 4px 8px;
    border: 1px solid var(--neutral-gray-300);
    border-radius: 4px;
    font: inherit;
  }

  button,
  select {
    cursor: pointer;
    background: white;
  }

  button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  input {
    width: 80px;
  }

  select {
    max-width: min(260px, 100%);
    text-overflow: ellipsis;
  }
</style>
