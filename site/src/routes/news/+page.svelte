<script>
  import { news, researchNotes } from '#lib/data/news.js';
  import { resolve } from '$app/paths';
  import PageHead from '#lib/components/PageHead.svelte';
  import SectionHead from '#lib/components/SectionHead.svelte';
  import NoteList from '#lib/components/NoteList.svelte';
</script>

<svelte:head>
  <title>News · TBRG</title>
  <meta
    name="description"
    content="News and articles from the Travel Behavior Research Group, including the walk-access map and the highway safety collaboration with HTOC and KMITL."
  />
</svelte:head>

<PageHead title="News" />

<section class="section">
  <div class="wrap">
    <!-- A news item is a full sentence, so it is set as a sentence and keeps its period. -->
    <ol class="items">
      {#each news as item (item.title)}
        <li>
          <p class="items__sentence">
            {#if item.href}
              <a href={resolve(item.href)}>{item.title}</a>
            {:else}
              {item.title}
            {/if}
          </p>
          <p class="meta"><time datetime={item.date}>{item.display}</time></p>
        </li>
      {/each}
    </ol>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead title="Articles" action={{ label: 'Read the articles', href: 'notes/' }} />
    <NoteList items={researchNotes} />
  </div>
</section>

<style>
  .items__sentence {
    max-width: 46rem;
    font-size: 1.25rem;
    line-height: 1.4;
    text-wrap: pretty;
  }
</style>
