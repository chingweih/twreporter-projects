<script module lang="ts">
  import EmbedCode from '@lab-reporter/ddd-shared/components/shared/EmbedCode.svelte'
  import { defineMeta } from '@storybook/addon-svelte-csf'
  import { components } from '../../components.config.ts'
  import ScrollFullLetter from './ScrollFullLetter.wc.svelte'

  const { Story } = defineMeta({
    title: 'Components/ScrollFullLetter',
    component: ScrollFullLetter,
    args: { config: './scroll-full-letter.json' },
    argTypes: { config: { control: 'text' } },
  })

  const editing = new URLSearchParams(location.search).has('edit')
</script>

<Story name="Default">
  {#snippet template(args)}
    {#if !editing}<p class="spacer">往下捲動</p>{/if}
    <twreporter-2026-12-fishercrew-scroll-full-letter config={args.config}
    ></twreporter-2026-12-fishercrew-scroll-full-letter>
    {#if !editing}
      <p class="spacer">結束</p>
      <EmbedCode
        componentName="scroll-full-letter"
        version={components['scroll-full-letter'].version}
        tagName="twreporter-2026-12-fishercrew-scroll-full-letter"
        {...args}
      />
    {/if}
  {/snippet}
</Story>

<style>
  .spacer {
    display: grid;
    place-items: center;
    height: 60vh;
    margin: 0;
  }
</style>
