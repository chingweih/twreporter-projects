<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf'
  import type { ComponentProps } from 'svelte'
  import EmbedCode from '../../components/editor/EmbedCode.svelte'
  import JitterChartElement from './JitterChart.wc.svelte'

  const { Story } = defineMeta({
    title: 'Components/JitterChart',
    component: JitterChartElement,
    render: template,
    args: {
      src: './jitter-chart/example.csv',
      config: './jitter-chart/example.json',
    },
    argTypes: {
      src: { control: 'text' },
      config: { control: 'text' },
      ratio: { control: 'number' },
    },
  })
</script>

{#snippet template(args: ComponentProps<typeof JitterChartElement>)}
  <JitterChartElement {...args} />
  <EmbedCode
    version={1}
    componentName="jitter-chart"
    tagName="twreporter-jitter-chart"
    {...args}
  />
{/snippet}

<Story name="Default" />
<Story
  name="Proceeds"
  args={{
    src: './jitter-chart/proceeds.csv',
    config: './jitter-chart/proceeds.json',
  }}
/>
