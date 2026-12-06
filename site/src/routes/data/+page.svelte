<script>
  import { asset, resolve } from '$app/paths';
  import { dataset, dataPolicy } from '#lib/data/datasets.js';
  import { site } from '#lib/data/site.js';
  import PageHead from '#lib/components/PageHead.svelte';
  import Toc from '#lib/components/Toc.svelte';
  import SectionHead from '#lib/components/SectionHead.svelte';

  /* One list feeds both the Toc and the section ids, so the two cannot drift apart. */
  const sections = {
    dataset: { id: 'walk-access-to-urban-rail', label: dataset.title },
    files: { id: 'files', label: 'Files' },
    policy: { id: 'how-we-handle-data', label: 'How we handle data' }
  };

  /* The map layers can be downloaded one by one; the poster is the image above. */
  const downloads = dataset.files.filter((f) => f.name.endsWith('.geojson') || f.name.endsWith('.json'));
</script>

<svelte:head>
  <title>Data · TBRG</title>
  <meta
    name="description"
    content="Open data from the Travel Behavior Research Group: walk-access isochrones to urban rail in Bangkok, station exits, district boundaries and a 16:9 poster."
  />
</svelte:head>

<PageHead
  title="Data"
  lede="We share research data when privacy and project agreements allow. Published files come with their license and a citation."
/>
<Toc items={Object.values(sections)} />

<section class="section">
  <div class="wrap">
    <div class="split">
      <figure class="figure">
        <img
          src={asset(dataset.poster)}
          width="1920"
          height="1080"
          alt="Poster map of Bangkok walk access to urban rail: white under 5 minutes, gold 5 to 10, orange 10 to 15, red beyond 15 at 4.0 km/h."
          decoding="async"
        />
      </figure>
      <div class="prose">
        <h2 id={sections.dataset.id}>{sections.dataset.label}</h2>
        <p>{dataset.summary}</p>
        <p class="meta">{dataset.citation}</p>
        <p class="actions">
          <a class="btn btn--primary" href={resolve('access/')}>Open the walk-access map</a>
          <a class="btn" href="mailto:{site.contact.email}?subject=Data%20access%20request">Ask about data access</a>
        </p>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead id={sections.files.id} title={sections.files.label} />
    <!-- The wrapper carries a tabindex on purpose: a horizontally scrollable region must be
         reachable by keyboard (WCAG 2.1.1), so it is a focusable, named region. -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="table-scroll" role="region" aria-label="Dataset files" tabindex="0">
      <table class="data-table">
        <caption>Walk access to urban rail, file by file</caption>
        <thead>
          <tr>
            <th scope="col">File</th>
            <th scope="col">What it holds</th>
          </tr>
        </thead>
        <tbody>
          {#each dataset.files as file (file.name)}
            <tr>
              <th scope="row"><code>{file.name}</code></th>
              <td>{file.detail}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <p class="aside">
      Files are GeoJSON in the EPSG:4326 coordinate system. They are built from OpenStreetMap data
      under the ODbL license. The copies on this site are simplified to about 55 m for display on the
      web. Full-resolution isochrones are available on request. If you are unsure which layer answers
      your question, write to us first and describe your use.
    </p>
    <ul class="downloads">
      {#each downloads as file (file.name)}
        <li>
          <a href={asset(/** @type {import('$app/types').AssetPath} */ ('geo/' + file.name))} download={file.name}
            ><code>{file.name}</code></a
          >
          <span>{file.detail}</span>
        </li>
      {/each}
    </ul>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead id={sections.policy.id} title={sections.policy.label} />
    <dl class="defs">
      {#each dataPolicy as item (item.term)}
        <div>
          <dt>{item.term}</dt>
          <dd>{item.detail}</dd>
        </div>
      {/each}
    </dl>
    <p class="aside">
      For other datasets held by the group, write to us with your name, your affiliation and your
      intended use.
    </p>
  </div>
</section>

<style>
  .downloads {
    display: grid;
    gap: 0.6rem;
    margin-top: 1.75rem;
  }
  .downloads li {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem 1.25rem;
  }
  .downloads span {
    color: var(--text-2);
  }
</style>
