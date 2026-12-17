<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf'
  import type { ComponentProps } from 'svelte'
  import EmbedCode from '../../components/editor/EmbedCode.svelte'
  import ScatterChartElement from './ScatterChart.wc.svelte'

  const { Story } = defineMeta({
    title: 'Components/ScatterChart',
    component: ScatterChartElement,
    render: template,
    args: {
      src: './scatter-chart/example.csv',
      config: './scatter-chart/example.json',
    },
    argTypes: {
      src: { control: 'text' },
      config: { control: 'text' },
      ratio: { control: 'number' },
    },
  })
</script>

{#snippet template(args: ComponentProps<typeof ScatterChartElement>)}
  <ScatterChartElement {...args} />
  <EmbedCode
    version={1}
    componentName="scatter-chart"
    tagName="twreporter-scatter-chart"
    src={args.src && new URL(args.src, document.baseURI).href}
    config={args.config && new URL(args.config, document.baseURI).href}
    ratio={args.ratio}
  />
{/snippet}

<Story name="Default" />
