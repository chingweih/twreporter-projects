<script lang="ts">
  import { createMultiHotkeyChordHandler } from '@tanstack/hotkeys'
  import type { Position } from './types.ts'

  const {
    position,
    stageWidth,
    stageHeight,
    label,
    active,
    onselect,
    onchange,
  }: {
    position: Position
    stageWidth: number
    stageHeight: number
    label: string
    active: boolean
    onselect: () => void
    onchange: (position: Position) => void
  } = $props()

  let drag:
    | { x: number; y: number; start: Position; resize: boolean }
    | undefined

  function adjust(start: Position, dx: number, dy: number, resize: boolean) {
    if (start === position && !dx && (resize || !dy)) return
    const x = start.x + (dx / stageWidth) * 100
    const y = start.y + (dy / stageHeight) * 100
    const width = start.width + (dx / stageWidth) * 100
    if (resize) {
      onchange({ ...start, width: Math.max(1, Number(width.toFixed(3))) })
    } else {
      onchange({
        ...start,
        x: Number(x.toFixed(3)),
        y: Math.min(100, Math.max(0, Number(y.toFixed(3)))),
      })
    }
  }

  function nudge(dx: number, dy: number, resize = false) {
    onselect()
    adjust(position, dx, dy, resize)
  }

  const handleKeydown = createMultiHotkeyChordHandler(
    {
      ArrowLeft: () => nudge(-1, 0),
      ArrowRight: () => nudge(1, 0),
      ArrowUp: () => nudge(0, -1),
      ArrowDown: () => nudge(0, 1),
      'Shift+ArrowLeft': () => nudge(-1, 0, true),
      'Shift+ArrowRight': () => nudge(1, 0, true),
      'Shift+ArrowUp': () => nudge(0, -1),
      'Shift+ArrowDown': () => nudge(0, 1),
    },
    { stopPropagation: false },
  )
</script>

<button
  type="button"
  aria-label={label}
  aria-pressed={active}
  onclick={onselect}
  onpointerdown={(event) => {
    if (!event.isPrimary || event.button !== 0) return
    onselect()
    event.currentTarget.setPointerCapture(event.pointerId)
    drag = {
      start: position,
      x: event.clientX,
      y: event.clientY,
      resize: event.shiftKey || event.target !== event.currentTarget,
    }
  }}
  onpointermove={(event) => {
    if (!drag || !event.currentTarget.hasPointerCapture(event.pointerId)) return
    adjust(
      drag.start,
      event.clientX - drag.x,
      event.clientY - drag.y,
      drag.resize,
    )
  }}
  onlostpointercapture={() => (drag = undefined)}
  onkeydown={handleKeydown}
>
  {#if active}
    <span
      style:right="{Math.max(
        0,
        ((position.x + position.width - 100) * stageWidth) / 100,
      )}px"
    ></span>
  {/if}
</button>

<style>
  button {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    padding: 0;
    background: transparent;
    border: 0;
    cursor: move;
    touch-action: none;
    user-select: none;
    outline: 1px dashed var(--photography-pastel);
    outline-offset: -1px;

    &[aria-pressed='true'],
    &:hover,
    &:focus-visible {
      outline: 2px solid var(--brand-main);
    }
  }

  span {
    position: absolute;
    bottom: 0;
    width: 20px;
    height: 20px;
    border: 2px solid white;
    background: var(--brand-main);
    cursor: ew-resize;
  }
</style>
