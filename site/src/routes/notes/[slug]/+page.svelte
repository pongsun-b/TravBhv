<script>
  import { resolve } from '$app/paths';
  import PageHead from '#lib/components/PageHead.svelte';

  let { data } = $props();
  const note = $derived(data.note);
</script>

<svelte:head>
  <title>{note.title} · Articles · TBRG</title>
  <meta name="description" content={note.summary} />
</svelte:head>

<article class="note">
  <PageHead title={note.title}>
    <p class="note__date"><time datetime={note.date}>{note.display}</time></p>
  </PageHead>
  <section class="section">
    <div class="wrap">
      <!-- The body is authored HTML from notes.js; the global .prose rules style it. -->
      <div class="prose">{@html note.body}</div>
      <p class="back-link"><a href={resolve('notes/')}>Read more articles</a></p>
    </div>
  </section>
</article>

<style>
  .note__date {
    margin-top: 1rem;
    font-size: 1rem;
    line-height: 1.5;
    color: var(--text-2);
  }
  /* A source line under a note, such as the paper a note draws on. */
  .prose :global(.cite) {
    font-size: 1rem;
    line-height: 1.5;
    color: var(--text-2);
  }
</style>
