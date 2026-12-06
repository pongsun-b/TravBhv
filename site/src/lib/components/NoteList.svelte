<script>
  import { resolve } from '$app/paths';

  /**
   * A list of articles: title link, date, summary. 'list' is the one-column .items list (global);
   * 'columns' sets up to three side by side, for Home.
   *
   * @type {{
   *   items: { slug: string, title: string, date: string, display: string, summary: string }[],
   *   level?: 2 | 3,
   *   layout?: 'list' | 'columns'
   * }}
   */
  let { items, level = 3, layout = 'list' } = $props();
</script>

<ol class={layout === 'columns' ? 'notes' : 'items'}>
  {#each items as note (note.slug)}
    <li>
      {#if level === 2}
        <h2><a href={resolve(`notes/${note.slug}/`)}>{note.title}</a></h2>
      {:else}
        <h3><a href={resolve(`notes/${note.slug}/`)}>{note.title}</a></h3>
      {/if}
      <p class="meta"><time datetime={note.date}>{note.display}</time></p>
      <p>{note.summary}</p>
    </li>
  {/each}
</ol>

<style>
  .notes { display: grid; gap: 2rem 2.5rem; }
  .notes h3 { margin-bottom: 0.25rem; }
  .notes .meta + p { margin-top: 0.5rem; }

  @container (min-width: 58rem) {
    .notes { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  }
</style>
