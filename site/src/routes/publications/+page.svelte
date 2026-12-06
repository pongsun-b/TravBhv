<script>
  import { site } from '#lib/data/site.js';
  import { publications } from '#lib/data/publications.js';
  import PageHead from '#lib/components/PageHead.svelte';

  let activeTheme = $state('all');
  let q = $state('');
  /** @type {HTMLInputElement | undefined} */
  let searchInput = $state();

  const total = publications.reduce((sum, group) => sum + group.items.length, 0);
  const themes = publications.map((g) => g.theme);

  const flat = publications.flatMap((group) =>
    group.items.map((item) => ({ ...item, theme: group.theme }))
  );

  let filtered = $derived.by(() => {
    const needle = q.trim().toLowerCase();
    return flat.filter((item) => {
      if (activeTheme !== 'all' && item.theme !== activeTheme) return false;
      if (!needle) return true;
      return (
        item.title.toLowerCase().includes(needle) ||
        item.authors.toLowerCase().includes(needle) ||
        item.note.toLowerCase().includes(needle)
      );
    });
  });

  let groups = $derived.by(() => {
    const out = [];
    for (const theme of themes) {
      const items = filtered.filter((i) => i.theme === theme);
      if (items.length) out.push({ theme, items });
    }
    return out;
  });

  let count = $derived.by(() => {
    const n = filtered.length;
    const query = q.trim();
    return (
      `${n} ${n === 1 ? 'result' : 'results'}` +
      (activeTheme !== 'all' ? ` in ${activeTheme}` : '') +
      (query ? ` matching “${query}”` : '')
    );
  });

  /* Clearing resets the theme and the query, then puts the cursor back in the search box. */
  function reset() {
    activeTheme = 'all';
    q = '';
    searchInput?.focus();
  }
</script>

<svelte:head>
  <title>Publications · TBRG</title>
  <meta
    name="description"
    content="Papers and book chapters from TBRG on transport, land use and ridership, electric vehicle adoption, environment, energy and the Thai economy."
  />
</svelte:head>

<PageHead title="Publications">
  {#snippet lede()}
    {total} selected papers and chapters. For a full and current list, see
    <a href={site.contact.scholar} target="_blank" rel="noopener noreferrer">Google Scholar</a>.
  {/snippet}
</PageHead>

<section class="section">
  <div class="wrap" data-pubs>
    <div class="pub-tools">
      <div class="seg" role="group" aria-label="Filter by theme">
        <button
          type="button"
          data-pub-filter="all"
          aria-pressed={activeTheme === 'all'}
          onclick={() => (activeTheme = 'all')}>All themes</button
        >
        {#each themes as theme (theme)}
          <button
            type="button"
            data-pub-filter={theme}
            aria-pressed={activeTheme === theme}
            onclick={() => (activeTheme = theme)}>{theme}</button
          >
        {/each}
      </div>

      <div class="pub-search">
        <label for="pub-search">Search</label>
        <input
          id="pub-search"
          type="search"
          bind:value={q}
          bind:this={searchInput}
          placeholder="Author, title or topic"
          aria-describedby="pub-count"
        />
      </div>
    </div>

    <p id="pub-count" class="meta" role="status" aria-live="polite">{count}</p>

    <div class="pub-empty" data-empty hidden={groups.length !== 0}>
      <h2>Nothing matches that search</h2>
      <p>
        Try a shorter term, a different author surname, or clear the filters to see all {total}
        entries.
      </p>
      <p class="actions">
        <button type="button" class="btn" data-clear onclick={reset}>Clear filters</button>
      </p>
    </div>

    {#each groups as group (group.theme)}
      <section class="pub-group" data-pub-group>
        <h2>{group.theme}</h2>
        <ul class="pubs">
          {#each group.items as pub (pub.title)}
            <li data-pub>
              <h3>{pub.title}</h3>
              <p class="meta">{pub.authors}</p>
              <p>{pub.note}</p>
              <p class="pub-ref">
                {#if pub.href}
                  <a href={pub.href} target="_blank" rel="noopener noreferrer">{pub.ref}</a>
                {:else}
                  {pub.ref}
                {/if}
              </p>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
  </div>
</section>

<style>
  .pub-tools { display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 1.25rem 2rem; }
  .pub-search { display: grid; gap: 0.35rem; flex: 1 1 16rem; max-width: 24rem; }
  #pub-count { margin-top: 1rem; margin-bottom: 2.5rem; }
  .pub-empty > * + * { margin-top: 0.75rem; }
  .pub-group + .pub-group { margin-top: 3.5rem; }
  .pub-group h2 { margin-bottom: 1.5rem; }
  .pubs { display: grid; gap: 2rem; }
  .pubs h3 { max-width: 46rem; text-wrap: pretty; }
  .pubs p { max-width: 46rem; margin-top: 0.35rem; }
  .pub-ref { font-size: 1rem; line-height: 1.5; }
</style>
