<script>
  import { resolve } from '$app/paths';
  import { site } from '#lib/data/site.js';
  import PageHead from '#lib/components/PageHead.svelte';
  import Toc from '#lib/components/Toc.svelte';
  import SectionHead from '#lib/components/SectionHead.svelte';
  import ForecastResults from '#lib/components/ForecastResults.svelte';
  import RoadNetworkMap from '#lib/components/RoadNetworkMap.svelte';
  import TrafficDashboard from '#lib/components/TrafficDashboard.svelte';
  import ForecastTabs from '#lib/components/ForecastTabs.svelte';
  import AccuracyTree from '#lib/components/AccuracyTree.svelte';

  let { data } = $props();
  const project = $derived(data.project);
  const c = $derived(project.content);
  const restricted = $derived(project.access === 'restricted');
  const requestHref = $derived(
    `mailto:${site.contact.email}?subject=${encodeURIComponent(`Project access request: ${project.shortTitle}`)}`
  );

  /* One list feeds both the Toc and the section ids, so the two cannot drift apart. */
  const sections = {
    network: { id: 'per-stations-and-road-sections', label: 'PER stations and road sections' },
    results: { id: 'results', label: 'Results' },
    dashboard: { id: 'traffic-dashboard', label: 'Traffic dashboard' },
    forecast: { id: 'forecast-against-actual', label: 'Forecast against actual' },
    facts: { id: 'key-facts', label: 'Key facts' },
    method: { id: 'how-the-forecasts-are-built', label: 'How the forecasts are built' },
    parts: { id: 'parts-of-the-project', label: 'Parts of the project' },
    references: { id: 'references', label: 'References' }
  };
</script>

<svelte:head>
  <title>{project.shortTitle} · Projects · TBRG</title>
  <meta name="description" content={project.summary} />
</svelte:head>

<PageHead title={project.title}>
  {#if c.mock}
    <p class="preview" role="note">
      Preview. Maps, charts and figures on this page use placeholder data until the project data
      is loaded.
    </p>
  {/if}
  {#each c.brief as para, i (i)}
    <p class={i === 0 ? 'lede' : 'brief'}>{para}</p>
  {/each}
</PageHead>
<Toc items={Object.values(sections)} />

<section class="section">
  <div class="wrap">
    <SectionHead id={sections.network.id} title={sections.network.label} />
    <RoadNetworkMap />
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead id={sections.results.id} title={sections.results.label} />
    <ForecastResults />
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead id={sections.dashboard.id} title={sections.dashboard.label} />
    <TrafficDashboard />
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead id={sections.forecast.id} title={sections.forecast.label} />
    <ForecastTabs />
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead id={sections.facts.id} title={sections.facts.label} />
    <dl class="stats key-facts">
      {#each c.keyFacts as f (f.label)}
        <div>
          <dt>{f.value}</dt>
          <dd>{f.label}</dd>
          <dd class="meta">{f.note}</dd>
        </div>
      {/each}
    </dl>

    <h3 class="accuracy-title">Model accuracy, MAPE</h3>
    <AccuracyTree tree={c.accuracyTree} />
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead id={sections.method.id} title={sections.method.label} />
    <dl class="defs">
      {#each c.howItIsBuilt as item (item.term)}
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
    <SectionHead id={sections.parts.id} title={sections.parts.label} />
    <ul class="work">
      {#each c.linesOfWork as line (line.title)}
        <li>
          <h3>{line.title}</h3>
          <p>{line.detail}</p>
        </li>
      {/each}
    </ul>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead id={sections.references.id} title={sections.references.label} />
    <h3>Studies reviewed</h3>
    <ul class="items">
      {#each c.references.studies as r (r.cite)}
        <li>
          <p>{r.cite}</p>
          <p class="meta">{r.note}</p>
        </li>
      {/each}
    </ul>
    <h3 class="data-title">Data and figures</h3>
    <ul class="bullets">
      {#each c.references.data as d (d)}
        <li>{d}</li>
      {/each}
    </ul>

    {#if restricted}
      <div class="panel on-surface gate">
        <h2>Detector records are shared on request</h2>
        <p>
          Station-level counts, forecasts and downloads are open to approved users. Tell us who you
          are, what the data is for, and which routes and years it should cover.
        </p>
        <p class="actions">
          <a class="btn btn--primary" href={requestHref}>Request access</a>
          <a class="btn" href={resolve('data/')}>See open data</a>
        </p>
      </div>
    {/if}
  </div>
</section>

<div class="wrap">
  <p class="back-link"><a href={resolve('projects/')}>See all projects</a></p>
</div>

<style>
  .preview,
  .brief {
    margin-top: 1rem;
  }

  /* Two figures a row, three on a wide page; each value stays on one line. */
  .key-facts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .key-facts dt {
    font-size: clamp(1.6rem, 2.6vw, 2rem);
    line-height: 1.2;
    white-space: nowrap;
  }

  .key-facts .meta {
    margin-top: 0.25rem;
  }

  .accuracy-title {
    margin-top: 3.5rem;
  }

  .data-title {
    margin-top: 2.5rem;
  }

  .gate {
    margin-top: 2.5rem;
  }

  .gate h2 + p {
    margin-top: 0.75rem;
  }

  /* On a phone a narrower gap keeps "2016 to 2025" on one line at 390 px; narrower still, a value wraps rather than overflow. */
  @container (max-width: 29.99rem) {
    .key-facts {
      column-gap: 1.5rem;
    }

    .key-facts dt {
      white-space: normal;
    }
  }

  @container (min-width: 48rem) {
    .key-facts {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }
  }
</style>
