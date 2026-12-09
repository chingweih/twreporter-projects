<svelte:options customElement="twreporter-2026-12-fishercrew-scroll-letters" />

<script lang="ts">
  import Layout from '@lab-reporter/ddd-shared/components/shared/Layout.svelte'
  import type { ComponentProps } from '@lab-reporter/ddd-shared/components/types.ts'
  import ScrollLetters from './ScrollLetters.svelte'

  const { config }: Pick<ComponentProps, 'config'> = $props()
</script>

<Layout hideInEditor>
  <ScrollLetters {config} host={$host()} />
</Layout>
