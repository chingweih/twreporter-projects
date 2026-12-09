<svelte:options customElement="twreporter-2026-12-fishercrew-scroll-letters" />

<script lang="ts">
  import Layout from '@lab-reporter/ddd-shared/components/shared/Layout.svelte'
  import type { ComponentProps } from '@lab-reporter/ddd-shared/components/types.ts'
  import ScrollLetters from './ScrollLetters.svelte'

  const { src, config }: ComponentProps = $props()
</script>

<Layout>
  <ScrollLetters {src} {config} />
</Layout>
