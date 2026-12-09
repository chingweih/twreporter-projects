<script module lang="ts">
  import EmbedCode from '@lab-reporter/ddd-shared/components/shared/EmbedCode.svelte'
  import { defineMeta } from '@storybook/addon-svelte-csf'
  import { components } from '../../components.config.ts'
  import ScrollLetters from './ScrollLetters.wc.svelte'

  const { Story } = defineMeta({
    title: 'Components/ScrollLetters',
    component: ScrollLetters,
    args: {
      src: './scroll-letters.csv',
      config: './scroll-letters.json',
    },
    argTypes: {
      src: { control: 'text' },
      config: { control: 'text' },
    },
  })
</script>

<Story name="Default">
  {#snippet template(args)}
    <ScrollLetters {...args} />
    <EmbedCode
      componentName="scroll-letters"
      version={components['scroll-letters'].version}
      tagName="twreporter-2026-12-fishercrew-scroll-letters"
      {...args}
    />
  {/snippet}
</Story>
