<script>
  import { resolve } from '$app/paths';
  import AccessMap from '#lib/components/AccessMap.svelte';
  import PageHead from '#lib/components/PageHead.svelte';
  import SectionHead from '#lib/components/SectionHead.svelte';
  import { walkAccessMethod, ptaNote } from '#lib/data/research.js';
  import { accessMeta, dataset } from '#lib/data/datasets.js';

  const stats = [
    { value: accessMeta.stations, label: 'urban-rail stations' },
    { value: accessMeta.exits, label: 'mapped station exits' },
    { value: accessMeta.feeders, label: 'boat piers' },
    { value: accessMeta.districts, label: 'Bangkok districts in the study area' },
    { value: accessMeta.walkSpeedKmh.toFixed(1), label: 'km/h default walking speed' }
  ];
</script>

<svelte:head>
  <title>Walk-access Map · TBRG</title>
  <meta
    name="description"
    content="Interactive map of the areas within a 5, 10 and 15 minute walk of an urban-rail station exit in Bangkok, at 3.6, 4.0 and 4.5 km/h, built from the OpenStreetMap walking network."
  />
</svelte:head>

<PageHead
  title="Walk-access Map"
  lede="This map shows the areas within a 5, 10 and 15 minute walk of an urban-rail station exit (isochrones). Walks follow the OpenStreetMap walking network at a typical 4.0 km/h. River and canal boat piers are an extra layer. Drag to move the map, scroll to zoom, and change the walking speed to see how quickly reach shrinks."
/>

<section class="section">
  <div class="wrap">
    <AccessMap />
  </div>
</section>

<section class="section">
  <div class="wrap">
    <dl class="stats stats--compact">
      {#each stats as stat (stat.label)}
        <div>
          <dt>{stat.value}</dt>
          <dd>{stat.label}</dd>
        </div>
      {/each}
    </dl>
    <p class="aside">
      OpenStreetMap data was last downloaded on {accessMeta.osmPulled}. Layers use the {accessMeta.crs}
      coordinate system. Study area: {accessMeta.study}. Lines: {accessMeta.lines}.
    </p>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead title="How the map is built" action={{ label: 'Open the dataset', href: 'data/' }} />
    <dl class="defs">
      {#each walkAccessMethod as item (item.term)}
        <div>
          <dt>{item.term}</dt>
          <dd>{item.detail}</dd>
        </div>
      {/each}
    </dl>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="prose">
      <h2>Related work by the group</h2>
      <p>{ptaNote}</p>
      <p>Cite the map as: {dataset.citation}</p>
      <p class="actions">
        <a class="btn btn--primary" href={resolve('data/')}>Download the data</a>
        <a class="btn" href={resolve('research/')}>Read the research</a>
      </p>
    </div>
  </div>
</section>
