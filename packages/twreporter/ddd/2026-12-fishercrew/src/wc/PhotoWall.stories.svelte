<script module lang="ts">
  import EmbedCode from '@lab-reporter/ddd-shared/components/shared/EmbedCode.svelte'
  import { defineMeta } from '@storybook/addon-svelte-csf'
  import { components } from '../../components.config.ts'
  import PhotoWall from './PhotoWall.wc.svelte'

  const { Story } = defineMeta({
    title: 'Components/PhotoWall',
    component: PhotoWall,
    args: { config: './photo-wall.json' },
    argTypes: { config: { control: 'text' } },
  })

  const editing = new URLSearchParams(location.search).has('edit')
</script>

<Story name="Default">
  {#snippet template(args)}
    <twreporter-2026-12-fishercrew-photo-wall config={args.config}
    ></twreporter-2026-12-fishercrew-photo-wall>
    {#if !editing}
      <EmbedCode
        componentName="photo-wall"
        version={components['photo-wall'].version}
        tagName="twreporter-2026-12-fishercrew-photo-wall"
        {...args}
      />
    {/if}
  {/snippet}
</Story>
