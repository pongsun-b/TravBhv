<script>
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import PageHead from '#lib/components/PageHead.svelte';
</script>

<svelte:head>
  <title>Page not found · TBRG</title>
</svelte:head>

<PageHead title="Page not found" lede="The link may be out of date, or the page may have moved.">
  <p class="actions">
    <a class="btn btn--primary" href={resolve('/')}>Go to the home page</a>
    <a class="btn" href={resolve('publications/')}>Browse publications</a>
  </p>
  <p class="meta">Error {page.status}</p>
</PageHead>
