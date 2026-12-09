<svelte:options
  customElement="twreporter-2026-12-fishercrew-scroll-full-letter"
/>

<script lang="ts">
  import Layout from '@lab-reporter/ddd-shared/components/shared/Layout.svelte'
  import type { ComponentProps } from '@lab-reporter/ddd-shared/components/types.ts'
  import { fontUrl } from '@lab-reporter/ddd-shared/utils/fonts.ts'
  import ScrollFullLetter from './ScrollFullLetter.svelte'

  const { config }: Pick<ComponentProps, 'config'> = $props()
</script>

<Layout hideInEditor fontUrls={[fontUrl.chenYuluoyanThin]}>
  <ScrollFullLetter {config} />
</Layout>
