<script lang="ts">
  import { fontFamily } from '@lab-reporter/ddd-shared/utils/fonts.ts'
  import { breakpoints } from '@lab-reporter/ddd-shared/utils/media-query.ts'
  import { MediaQuery } from 'svelte/reactivity'
  import { innerHeight, scrollY } from 'svelte/reactivity/window'
  import type { ScrollFullLetterConfig } from './types.ts'

  // Pages waiting under the current one, by depth; read pages fly off tilted.
  const STACK_ROTATIONS = [0, -2.96, -4.82]
  const GONE_ROTATION = -8

  const { config }: { config: ScrollFullLetterConfig } = $props()

  const desktop = new MediaQuery(`width >= ${breakpoints.desktop}px`)

  // All pages form one stack. Each translation is a scroll step; a page
  // without translations still gets one.
  const pages = $derived(
    config.letters.flatMap((letter, letterIndex) =>
      letter.pages.map((page) => ({ ...page, letterIndex })),
    ),
  )
  const steps = $derived(
    pages.flatMap((page, pageIndex) =>
      page.translations.length
        ? page.translations.map((_, translation) => ({
            pageIndex,
            translation,
          }))
        : [{ pageIndex, translation: -1 }],
    ),
  )

  let root: HTMLElement | undefined = $state()
  const stepIndex = $derived.by(() => {
    void scrollY.current
    const rect = root?.getBoundingClientRect()
    if (!rect) return 0
    const scrollable = rect.height - (innerHeight.current ?? 0)
    const progress = Math.min(Math.max(-rect.top / scrollable, 0), 1)
    return Math.min(Math.floor(progress * steps.length), steps.length - 1)
  })
  const step = $derived(steps[stepIndex])
  const letter = $derived(config.letters[pages[step.pageIndex].letterIndex])
  // The current translation's position among all translations in its letter.
  const progress = $derived(
    steps
      .slice(0, stepIndex + 1)
      .filter(
        ({ pageIndex, translation }) =>
          translation >= 0 &&
          pages[pageIndex].letterIndex === pages[step.pageIndex].letterIndex,
      ).length - 1,
  )
  const total = $derived(
    letter.pages.reduce((sum, page) => sum + page.translations.length, 0),
  )

  // Scrolling opens the step's translation; the eye buttons override that
  // until the next step.
  let toggled: { step: number; open: Record<number, boolean> } = $state({
    step: -1,
    open: {},
  })
  const isOpen = (translation: number) =>
    (toggled.step === stepIndex ? toggled.open[translation] : undefined) ??
    translation === step.translation
  function toggle(translation: number) {
    const open = toggled.step === stepIndex ? toggled.open : {}
    toggled = {
      step: stepIndex,
      open: { ...open, [translation]: !isOpen(translation) },
    }
  }

  let width = $state(0)
  let height = $state(0)
  // Page height / width, known after each image loads.
  const ratios: Record<number, number> = $state({})
  function size(index: number) {
    const ratio = ratios[index] ?? 885 / 1249
    const pageWidth = Math.min(width, height / ratio)
    return { width: pageWidth, height: pageWidth * ratio }
  }
</script>

{#snippet eye(open: boolean)}
  <svg viewBox="0 0 24 24" aria-hidden="true">
    {#if open}
      <path
        d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"
      />
    {:else}
      <path
        d="M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z"
      />
    {/if}
  </svg>
{/snippet}

<section
  class="full-letter"
  bind:this={root}
  style:--steps={steps.length}
  style:--handwriting={fontFamily('chenYuluoyanThin')}
>
  <div
    class="stage"
    class:desktop={desktop.current}
    style:--texture={desktop.current ? `url(${config.background})` : undefined}
  >
    <aside>
      <p class="caption">{letter.title}<br />{letter.description}</p>
      <ol class="progress" aria-label="翻譯進度">
        {#each { length: total }, i (i)}
          <li class:done={i < progress} class:current={i === progress}></li>
        {/each}
      </ol>
    </aside>
    <div class="pages" bind:clientWidth={width} bind:clientHeight={height}>
      {#each pages as page, i (i)}
        {@const depth = i - step.pageIndex}
        <div
          class="page"
          class:gone={depth < 0}
          style:width="{size(i).width}px"
          style:height="{size(i).height}px"
          style:rotate="{depth < 0
            ? GONE_ROTATION
            : STACK_ROTATIONS[Math.min(depth, 2)]}deg"
          style:z-index={pages.length - i}
        >
          <img
            src={page.src}
            alt=""
            onload={(event) => {
              const image = event.currentTarget as HTMLImageElement
              ratios[i] = image.naturalHeight / image.naturalWidth
            }}
          />
          {#if depth === 0}
            {#each page.translations as { y, content }, t (t)}
              {@const open = isOpen(t)}
              <div class="translation" class:open style:top="{y}%">
                <button
                  type="button"
                  aria-label={open ? '隱藏翻譯' : '顯示翻譯'}
                  aria-pressed={open}
                  onclick={() => toggle(t)}
                >
                  {@render eye(open)}
                </button>
                {#if open}<p>{content}</p>{/if}
              </div>
            {/each}
          {/if}
        </div>
      {/each}
    </div>
  </div>
</section>

<style>
  .full-letter {
    width: 100vw;
    /* Each translation takes one to three mouse-wheel clicks. */
    height: calc(var(--steps) * 200px + 100svh);
    margin-inline: calc(50% - 50vw);
    /* The CMS embed wrapper centers text. */
    text-align: start;
  }

  .stage {
    position: sticky;
    top: 0;
    display: grid;
    grid-template-rows: auto 1fr;
    gap: 24px;
    height: 100svh;
    padding: 24px;
    overflow: hidden;
    background: #061220;

    &::before {
      content: '';
      position: absolute;
      inset: 0;
      background: var(--texture) center / cover;
      mix-blend-mode: overlay;
      pointer-events: none;
    }

    &.desktop {
      grid-template-rows: none;
      grid-template-columns: 1fr 256px;
      gap: 48px;
      padding-inline: 64px;

      aside {
        order: 1;
      }
    }
  }

  aside {
    position: relative;
    display: grid;
    align-content: start;
    gap: 16px;
  }

  .caption {
    margin: 0;
    padding-bottom: 16px;
    border-bottom: 1px solid var(--photography-pastel);
    color: var(--neutral-gray-300);
    font-size: 18px;
    line-height: 2.1;
    letter-spacing: 0.108px;
  }

  .progress {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;

    li {
      width: 30px;
      height: 20px;
      background: var(--neutral-gray-800);
      transition: background 0.3s;

      &.done {
        background: var(--neutral-gray-600);
      }

      &.current {
        background: var(--neutral-gray-200);
      }
    }
  }

  .pages {
    position: relative;
    min-height: 0;
  }

  .page {
    position: absolute;
    inset: 0;
    margin: auto;
    container-type: inline-size;
    box-shadow: -4px 4px 20px rgb(0 0 0 / 0.15);
    transition:
      translate 0.8s ease-in-out,
      rotate 0.8s ease-in-out;

    &.gone {
      translate: 0 -120svh;
    }

    img {
      display: block;
      width: 100%;
      height: 100%;
    }
  }

  .translation {
    position: absolute;
    left: 9%;
    display: flex;
    gap: 1.9cqi;
    width: max-content;
    max-width: 82%;
    padding: 0 0.8cqi;
    background: rgb(255 255 255 / 0.5);
    backdrop-filter: blur(5px);
    color: var(--photography-heavy);

    &.open {
      background: rgb(255 255 255 / 0.9);
    }

    button {
      flex: none;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      cursor: pointer;
    }

    svg {
      display: block;
      width: max(1.9cqi, 14px);
      height: max(4.4cqi, 32px);
      fill: currentColor;
    }

    p {
      margin: 0;
      font-family: var(--handwriting);
      font-size: max(3.84cqi, 14px);
      line-height: 1.15;
      white-space: pre-line;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .page {
      transition: none;
    }
  }
</style>
