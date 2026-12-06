<script>
  import { resolve } from '$app/paths';
  import { site } from '#lib/data/site.js';
  import SectionHead from '#lib/components/SectionHead.svelte';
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
</script>

<svelte:head>
  <title>{project.shortTitle} · Projects · TBRG</title>
  <meta name="description" content={project.summary} />
</svelte:head>

<!-- 1. Brief -->
<section class="wrap page-head">
  <p class="crumb"><a href={resolve('projects/')}>Projects</a></p>
  {#if restricted}
    <p class="badge">
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
      Restricted access
    </p>
  {/if}
  <h1>{project.title}</h1>
  {#if c.mock}
    <p class="mock" role="note">
      Preview. Maps, charts and figures on this page use placeholder data until the project data
      is loaded.
    </p>
  {/if}
  {#each c.brief as para, i (i)}
    <p class={i === 0 ? 'lede' : 'brief'}>{para}</p>
  {/each}
</section>

<!-- 2. Maps: the national network, then the forecast dashboard around Bangkok -->
<section class="section section--flush">
  <div class="wrap">
    <SectionHead title="PER stations and road sections" meta="Interactive map" />
    <RoadNetworkMap />
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead title="Traffic dashboard" meta="Interactive map" />
    <TrafficDashboard />
  </div>
</section>

<!-- 3. Time series -->
<section class="section">
  <div class="wrap">
    <SectionHead title="Forecast against actual" meta="Time series" />
    <ForecastTabs />
  </div>
</section>

<!-- 4. Key facts -->
<section class="section">
  <div class="wrap">
    <SectionHead title="Key facts" />
    <div class="facts">
      {#each c.keyFacts as f (f.label)}
        <div class="fact">
          <span class="fact__label">{f.label}</span>
          <span class="fact__value">{f.value}</span>
          <span class="fact__note">{f.note}</span>
        </div>
      {/each}
    </div>

    <h3 class="sub">Model accuracy, MAPE</h3>
    <AccuracyTree tree={c.accuracyTree} />
  </div>
</section>

<!-- 5. How it is built -->
<section class="section">
  <div class="wrap">
    <SectionHead title="How the forecasts are built" />
    <dl class="method">
      {#each c.howItIsBuilt as item (item.term)}
        <div>
          <dt>{item.term}</dt>
          <dd>{item.detail}</dd>
        </div>
      {/each}
    </dl>
  </div>
</section>

<!-- 6. Lines of work -->
<section class="section">
  <div class="wrap">
    <SectionHead title="Parts of the project" />
    <ol class="lines">
      {#each c.linesOfWork as line (line.title)}
        <li>
          <h3>{line.title}</h3>
          <p>{line.detail}</p>
        </li>
      {/each}
    </ol>
  </div>
</section>

<!-- 7. References -->
<section class="section">
  <div class="wrap">
    <SectionHead title="References" />
    <h3 class="ref-head">Studies reviewed</h3>
    <ol class="refs">
      {#each c.references.studies as r (r.cite)}
        <li>
          <p class="refs__cite">{r.cite}</p>
          <p class="refs__note">{r.note}</p>
        </li>
      {/each}
    </ol>
    <h3 class="ref-head">Data and figures</h3>
    <ul class="refs refs--data">
      {#each c.references.data as d (d)}
        <li><p class="refs__cite">{d}</p></li>
      {/each}
    </ul>

    {#if restricted}
      <div class="gate">
        <h2>Detector records are shared on request</h2>
        <p>
          Station-level counts, forecasts and downloads are open to approved users. Tell us who you
          are, what the data is for, and which routes and years it should cover.
        </p>
        <div class="gate__actions">
          <a class="btn btn--primary" href={requestHref}>Request access</a>
          <a class="btn btn--ghost" href={resolve('data/')}>See open data</a>
        </div>
      </div>
    {/if}
  </div>
</section>

<style>
  .page-head {
    padding-block: clamp(2.5rem, 6vw, 4.5rem) var(--space-2xl);
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
    align-items: flex-start;
  }

  .page-head h1 {
    font-size: var(--fs-h1);
    line-height: var(--lh-display);
    letter-spacing: var(--tracking-display);
    max-width: 30ch;
    margin: 0;
  }

  .brief {
    color: var(--ink-2);
    max-width: var(--measure);
    margin: 0;
  }

  .mock {
    margin: 0;
    padding: 0.5rem 0.85rem;
    font-size: var(--fs-sm);
    color: var(--ink-2);
    border: 1px dashed var(--line-strong);
    border-radius: var(--r-control);
  }

  .sub {
    margin: 0 0 var(--space-md);
  }

  .crumb {
    font-family: var(--font-mono);
    font-size: var(--fs-meta);
    letter-spacing: 0.12em;
    text-transform: uppercase;
    margin: 0;
  }

  .badge {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    margin: 0;
    padding: 0.25rem 0.65rem;
    font-family: var(--font-mono);
    font-size: var(--fs-meta);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--accent-ink);
    background: var(--accent-soft);
    border: 1px solid var(--accent-line);
    border-radius: 999px;
  }

  .facts {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-lg);
    border-top: 1px solid var(--line);
    padding-top: var(--space-lg);
    margin-bottom: var(--space-2xl);
  }

  .fact {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .fact__label {
    font-family: var(--font-mono);
    font-size: var(--fs-meta);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--muted);
  }

  .fact__value {
    font-family: var(--font-display);
    font-size: clamp(1.5rem, 3vw, 2.1rem);
    font-weight: 500;
    color: var(--ink);
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
    line-height: 1.1;
  }

  .fact__note {
    font-size: var(--fs-caption);
    color: var(--muted);
  }

  .method {
    margin: 0;
    border-top: 1px solid var(--line);
  }

  .method > div {
    display: grid;
    grid-template-columns: 10rem minmax(0, 1fr);
    gap: var(--space-lg);
    padding-block: var(--space-md);
    border-bottom: 1px solid var(--line);
  }

  .method dt {
    font-family: var(--font-mono);
    font-size: var(--fs-meta);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--muted);
    padding-top: 0.2rem;
  }

  .method dd {
    margin: 0;
    font-size: var(--fs-sm);
    color: var(--ink-2);
    max-width: var(--measure);
  }

  .lines {
    list-style: none;
    margin: 0;
    padding: 0;
    border-top: 1px solid var(--line);
    counter-reset: line;
  }

  .lines li {
    counter-increment: line;
    display: grid;
    grid-template-columns: 2.5rem minmax(0, 1fr);
    column-gap: var(--space-sm);
    padding-block: var(--space-md);
    border-bottom: 1px solid var(--line);
  }

  .lines li::before {
    content: counter(line, decimal-leading-zero);
    font-family: var(--font-mono);
    font-size: var(--fs-meta);
    color: var(--muted);
    padding-top: 0.25rem;
    grid-row: span 2;
  }

  .lines h3 {
    margin: 0 0 0.25rem;
  }

  .lines p {
    margin: 0;
    font-size: var(--fs-sm);
    color: var(--ink-2);
    max-width: var(--measure);
  }

  .ref-head {
    margin: 0 0 var(--space-sm);
    font-size: var(--fs-sm);
    font-family: var(--font-mono);
    font-weight: 400;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--muted);
  }

  .refs {
    margin: 0 0 var(--space-xl);
    padding-left: 1.4rem;
    border-top: 1px solid var(--line);
  }

  .refs li {
    padding-block: var(--space-sm);
    border-bottom: 1px solid var(--line);
  }

  .refs p {
    margin: 0;
    max-width: var(--measure);
  }

  .refs__cite {
    font-size: var(--fs-sm);
    color: var(--ink);
  }

  .refs__note {
    font-size: var(--fs-caption);
    color: var(--muted);
    margin-top: 0.2rem !important;
  }

  .gate {
    margin-top: var(--space-xl);
    background: var(--bg);
    border: 1px solid var(--line);
    border-radius: var(--r-surface);
    padding: var(--space-xl);
    box-shadow: var(--shadow-1);
    max-width: 72ch;
  }

  .gate h2 {
    margin: 0 0 var(--space-md);
  }

  .gate p {
    font-size: var(--fs-sm);
    color: var(--ink-2);
    margin: 0;
  }

  .gate__actions {
    display: flex;
    gap: var(--space-sm);
    flex-wrap: wrap;
    margin-top: var(--space-lg);
  }

  @media (max-width: 900px) {
    .facts {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .method > div {
      grid-template-columns: 1fr;
      gap: var(--space-xs);
    }
  }
</style>
