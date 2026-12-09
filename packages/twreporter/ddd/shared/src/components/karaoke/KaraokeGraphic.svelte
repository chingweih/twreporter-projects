<script lang="ts">
  import { createGraphic } from '../../utils/graphic-data.svelte.ts'
  import Shell from '../shared/Shell.svelte'
  import type { ComponentProps } from '../types.ts'
  import Karaoke from './Karaoke.svelte'
  import { karaokeConfig } from './types.ts'

  const { config }: Pick<ComponentProps, 'config'> = $props()
  const graphic = createGraphic(
    'twreporter-karaoke',
    karaokeConfig.configSchema,
    () => ({ config }),
  )
  const data = $derived(graphic.config)
</script>

{#if data}
  <Karaoke config={data} />
{:else}
  <Shell
    backdrop={false}
    error={graphic.error}
    loading={graphic.loading}
    empty
  />
{/if}
