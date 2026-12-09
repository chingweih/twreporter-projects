<svelte:options customElement="twreporter-karaoke" />

<script lang="ts">
  import { fontUrl } from '../../utils/fonts.ts'
  import Layout from '../shared/Layout.svelte'
  import type { ComponentProps } from '../types.ts'
  import KaraokeGraphic from './KaraokeGraphic.svelte'

  const { config }: Pick<ComponentProps, 'config'> = $props()
</script>

<Layout fontUrls={Object.values(fontUrl)}>
  <KaraokeGraphic {config} />
</Layout>

<style>
  :host {
    display: block;
  }
</style>
