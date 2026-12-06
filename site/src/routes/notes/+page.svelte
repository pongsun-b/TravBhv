<script>
  import { notes } from '#lib/data/notes.js';
  import PageHead from '#lib/components/PageHead.svelte';
  import NoteList from '#lib/components/NoteList.svelte';
</script>

<svelte:head>
  <title>Articles · TBRG</title>
  <meta
    name="description"
    content="Articles from the Travel Behavior Research Group: walk access to urban rail, primal and dual access, and how PTAI differs from the walk-access map."
  />
</svelte:head>

<PageHead
  title="Articles"
  lede="Longer pieces on method and interpretation, carried over from the group's previous site."
/>

<section class="section">
  <div class="wrap">
    <NoteList items={notes} level={2} />
  </div>
</section>
