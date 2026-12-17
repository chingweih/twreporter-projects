<svelte:options customElement={{ tag: 'twreporter-table' }} />

<script lang="ts">
  import Layout from '../../components/layout/Layout.svelte'
  import Table from '../../components/table/Table.svelte'
  import type { ComponentProps } from '../../components/types.ts'

  let { src, config, ratio }: ComponentProps = $props()
</script>

<Layout>
  <Table {src} {config} {ratio} />
</Layout>
