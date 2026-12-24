<script lang="ts">
  import { themeToStyle } from '../../../config/theme.ts'
  import { fontFamily } from '../../utils/text/fonts.ts'
  import KaraokePath from './KaraokePath.svelte'
  import { cueProgress } from './timing.ts'
  import type { Captions, KaraokeConfig } from './types.ts'

  const { config }: { config: KaraokeConfig } = $props()

  let audio = $state<HTMLAudioElement>()
  let paused = $state(true)
  let currentTime = $state(0)
  let playbackFailed = $state(false)
  const font = $derived(fontFamily(config.font ?? 'default'))

  $effect(() => {
    const player = audio
    if (!player || paused) return

    let frame: number
    const updateTime = () => {
      currentTime = player.currentTime
      frame = requestAnimationFrame(updateTime)
    }

    updateTime()
    return () => cancelAnimationFrame(frame)
  })

  const autoplayUrl = $derived(config.autoplay ? config.audioUrl : undefined)

  function observeAutoplay(button: HTMLButtonElement) {
    const player = audio
    if (!autoplayUrl || !player) return

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return
      observer.disconnect()
      if (player.paused && !player.currentTime) void play(player, true)
    })
    observer.observe(button)
    return () => observer.disconnect()
  }

  function pauseOffscreen(container: HTMLElement) {
    const observer = new IntersectionObserver((entries) => {
      if (!entries.at(-1)?.isIntersecting && audio && !audio.paused) {
        audio.pause()
      }
    })
    observer.observe(container)
    return () => observer.disconnect()
  }

  function togglePlayback() {
    if (!audio) return
    if (!audio.paused) {
      audio.pause()
      return
    }

    void play(audio, false)
  }

  async function play(player: HTMLAudioElement, automatic: boolean) {
    playbackFailed = false
    try {
      await player.play()
    } catch (cause) {
      if (cause instanceof DOMException) {
        if (cause.name === 'AbortError') return
        if (automatic && cause.name === 'NotAllowedError') return
      }
      playbackFailed = true
    }
  }
</script>

<audio
  bind:this={audio}
  {@attach (player) => () => player.pause()}
  src={config.audioUrl}
  preload="metadata"
  onplay={() => (paused = false)}
  onpause={() => (paused = true)}
  onended={() => (paused = true)}
  ontimeupdate={(event) => (currentTime = event.currentTarget.currentTime)}
  onemptied={() => {
    paused = true
    currentTime = 0
    playbackFailed = false
  }}
  onerror={() => {
    paused = true
    playbackFailed = true
  }}
></audio>

{#snippet track(cues: Captions)}
  <p>
    {#each cues as cue}
      {@const progress = cueProgress(cue, currentTime)}
      <span
        class:pending={progress === 0}
        class:sweeping={progress > 0 && progress < 1}
        style:--progress="{progress * 100}%">{cue.text}</span
      >{/each}
  </p>
{/snippet}

{#snippet divider()}
  <div class="divider" aria-hidden="true">{'～'.repeat(31)}</div>
{/snippet}

<div
  class="karaoke"
  {@attach pauseOffscreen}
  class:image={config.backgroundImageUrl}
  class:wide={config.wide}
  style={themeToStyle(config.theme)}
  style:--font={font}
  style:--alternative-font={fontFamily(config.alternativeFont ?? 'default')}
>
  {#if config.backgroundImageUrl}
    <img src={config.backgroundImageUrl} alt="" />
  {:else}
    {@render divider()}
  {/if}

  <div class="content">
    <div class="header">
      <button type="button" onclick={togglePlayback} {@attach observeAutoplay}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d={paused ? 'M7 4v16l13-8z' : 'M6 4h4v16H6zm8 0h4v16h-4z'} />
        </svg>
        <span class="sr-only">{paused ? '播放音訊' : '暫停音訊'}</span>
      </button>
      {#if config.intro}
        <p class="intro">{config.intro}</p>
      {/if}
    </div>

    <div class="main" style:text-align={config.textAlign}>
      {#if config.textPaths}
        <KaraokePath
          cues={config.captions}
          paths={config.textPaths}
          textAlign={config.textAlign}
          fontFamily={font}
          {currentTime}
        />
      {:else}
        {@render track(config.captions)}
      {/if}
    </div>

    {#if config.alternativeCaptions?.length}
      <div
        class="alternatives"
        style:text-align={config.alternativeTextAlign ??
          (config.centerAlternativeCaptions ? 'center' : 'left')}
      >
        {#each config.alternativeCaptions as alternative}
          {@render track(alternative.captions)}
        {/each}
      </div>
    {/if}

    {#if playbackFailed}
      <p class="error" role="status">無法播放音訊</p>
    {/if}
  </div>

  {#if !config.backgroundImageUrl}
    {@render divider()}
  {/if}
</div>

<style>
  /* Centered on the parent; may break out of a narrower article column. */
  .karaoke {
    --width: min(850px, 100vw);

    display: grid;
    gap: 1.25rem;
    width: var(--width);
    margin-inline: calc((100% - var(--width)) / 2);
    padding: clamp(1rem, 4%, 2rem) clamp(1rem, 5%, 3rem);
    background: var(--ddd-background);
    color: var(--ddd-text-primary);
  }

  .karaoke.wide {
    --width: min(1200px, 100vw);
  }

  .karaoke.image {
    position: relative;
    isolation: isolate;
    aspect-ratio: 3 / 2;
    padding: 0;
  }

  img {
    position: absolute;
    inset: 0;
    z-index: -1;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .divider {
    justify-self: center;
    max-width: 100%;
    overflow: hidden;
    color: var(--ddd-text-muted);
    font:
      18px / 1 'Noto Sans TC',
      sans-serif;
    white-space: nowrap;
  }

  .content {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
  }

  .image .content {
    padding: clamp(1.25rem, 4.5%, 2.75rem);
    background: linear-gradient(
      to right,
      color-mix(in srgb, var(--ddd-background) 80%, transparent),
      color-mix(in srgb, var(--ddd-background) 30%, transparent)
    );
  }

  .header {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
  }

  .image .header {
    align-items: start;
  }

  .intro {
    padding: 0 0.3em 0.3em;
    border-bottom: 1px solid currentColor;
    font:
      var(--text-m) / 2.1 'Noto Sans TC',
      sans-serif;
    text-align: center;
  }

  .main {
    font: 40px / 1.4 var(--font);
  }

  .image .main {
    max-width: 10em;
  }

  .alternatives {
    display: grid;
    gap: 0.5rem;
    color: var(--ddd-text-secondary);
    font: var(--text-xs) / 2.1 var(--alternative-font);
  }

  .image .alternatives {
    margin-top: auto;
  }

  p {
    margin: 0;
    overflow-wrap: anywhere;
    white-space: pre-wrap;
    mix-blend-mode: plus-lighter;
  }

  .pending {
    opacity: 0.3;
  }

  .sweeping {
    mask-image: linear-gradient(
      to right,
      black var(--progress),
      rgb(0 0 0 / 30%) 0
    );
  }

  button {
    display: grid;
    place-items: center;
    width: 2.5rem;
    height: 2.5rem;
    padding: 0;
    border: none;
    background: var(--ddd-text-primary);
    color: var(--ddd-background);
    cursor: pointer;
  }

  button:hover {
    opacity: 0.8;
  }

  button:focus-visible {
    outline: 2px solid var(--ddd-text-primary);
    outline-offset: 2px;
  }

  button svg {
    width: 1.25rem;
    height: 1.25rem;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .error {
    color: var(--ddd-text-error);
  }
</style>
