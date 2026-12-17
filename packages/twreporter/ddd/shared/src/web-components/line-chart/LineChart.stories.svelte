<script module lang="ts">
  import { defineMeta } from '@storybook/addon-svelte-csf'
  import type { ComponentProps } from 'svelte'
  import EmbedCode from '../../components/editor/EmbedCode.svelte'
  import LineChartElement from './LineChart.wc.svelte'

  const { Story } = defineMeta({
    title: 'Components/LineChart',
    component: LineChartElement,
    render: template,
    args: {
      src: './line-chart/example.csv',
      config: './line-chart/example.json',
    },
    argTypes: {
      src: { control: 'text' },
      config: { control: 'text' },
      ratio: { control: 'number' },
    },
  })
</script>

{#snippet template(args: ComponentProps<typeof LineChartElement>)}
  <LineChartElement {...args} />
  <EmbedCode
    version={1}
    componentName="line-chart"
    tagName="twreporter-line-chart"
    src={args.src && new URL(args.src, document.baseURI).href}
    config={args.config && new URL(args.config, document.baseURI).href}
    ratio={args.ratio}
  />
{/snippet}

<Story name="Default" />
