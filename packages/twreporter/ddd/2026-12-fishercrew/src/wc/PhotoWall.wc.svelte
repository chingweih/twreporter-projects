<svelte:options customElement="twreporter-2026-12-fishercrew-photo-wall" />

<script lang="ts">
  import Layout from '@lab-reporter/ddd-shared/components/layout/Layout.svelte'
  import type { ComponentProps } from '@lab-reporter/ddd-shared/components/types.ts'
  import { fontUrl } from '@lab-reporter/ddd-shared/utils/text/fonts.ts'
  import PhotoWall from './PhotoWall.svelte'

  const { config }: Pick<ComponentProps, 'config'> = $props()
</script>

<Layout hideInEditor fontUrls={[fontUrl.chenYuluoyanThin]}>
  <PhotoWall {config} />
</Layout>
