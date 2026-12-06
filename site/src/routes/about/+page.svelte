<script>
  import { resolve } from '$app/paths';
  import { site } from '#lib/data/site.js';
  import { facultyInterests } from '#lib/data/research.js';
  import PageHead from '#lib/components/PageHead.svelte';
  import SectionHead from '#lib/components/SectionHead.svelte';
  import WorkList from '#lib/components/WorkList.svelte';

  const facts = [
    { term: 'Founded', detail: '2023' },
    { term: 'Division', detail: 'Transportation Engineering' },
    { term: 'Faculty', detail: '1' },
    { term: 'Researchers', detail: '8 current, 6 alumni' },
    { term: 'Focus city', detail: 'Bangkok and the Bangkok Metropolitan Region' },
    { term: 'Open data', detail: 'Walk-access isochrones to urban rail' }
  ];

  const principles = [
    {
      term: 'Evidence for every claim',
      detail:
        'Every claim on this site comes from a survey, a network model or a published paper. Where a number is illustrative, the page says so.'
    },
    {
      term: 'Measuring the walk to the station',
      detail:
        'The walk to the station decides whether a rail service is usable, so we measure access from the station exits outward.'
    },
    {
      term: 'Data shared for reuse',
      detail:
        'We share data with documentation and a citation whenever privacy and agreements allow.'
    },
    {
      term: 'Published methods',
      detail:
        'We publish method notes, limits and known gaps, written for readers who are not modelers.'
    }
  ];

  const timeline = [
    { year: '2023', text: 'The group forms within Transportation Engineering at Chulalongkorn University.' },
    { year: '2024', text: 'Highway safety collaboration with HTOC and KMITL.' },
    { year: '2026', text: 'Walk-access isochrones to urban rail published as open data and an interactive map.' }
  ];
</script>

<svelte:head>
  <title>About · TBRG</title>
  <meta
    name="description"
    content="TBRG is the Travel Behavior Research Group in the Department of Civil Engineering at Chulalongkorn University. What the group studies and how it works."
  />
</svelte:head>

<PageHead
  title="About the group"
  lede="TBRG is the Travel Behavior Research Group, based in the {site.affiliation.dept} at {site.affiliation.university}. We survey and model how people travel, and engineers and planners use the results."
/>

<section class="section">
  <div class="wrap">
    <div class="split">
      <div class="prose">
        <h2>Why the group exists</h2>
        <p>
          People decide each day when to travel, which mode to take and which route to follow. We
          measure those decisions so that transport systems can be planned around them.
        </p>
        <p>
          We run travel-behavior surveys, analyze mobile and GPS traces, and build network models of
          how far people can reach. We write up the results for planners and policy teams.
        </p>
      </div>
      <dl class="facts panel on-surface">
        {#each facts as fact (fact.term)}
          <div>
            <dt>{fact.term}</dt>
            <dd>{fact.detail}</dd>
          </div>
        {/each}
      </dl>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead title="Research areas" action={{ label: 'All research', href: 'research/' }} />
    <WorkList />
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead title="How we work" />
    <dl class="defs">
      {#each principles as item (item.term)}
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
    <div class="split">
      <div class="prose">
        <h2>Where we are based</h2>
        <p>
          The group works in the Transportation Engineering division, alongside the department's
          wider research on logistics, economics and sustainable urban development.
        </p>
        <p>Research interests across the division:</p>
        <ul class="bullets">
          {#each facultyInterests as interest (interest)}
            <li>{interest}</li>
          {/each}
        </ul>
      </div>
      <div>
        <h2>Milestones</h2>
        <ol class="timeline">
          {#each timeline as item (item.year)}
            <li>
              <span class="timeline__year">{item.year}</span>
              <span>{item.text}</span>
            </li>
          {/each}
        </ol>
        <div class="panel on-surface cta">
          <h3>Work with the group</h3>
          <p>Write to us about collaboration, data access or graduate supervision.</p>
          <p class="actions">
            <a class="btn btn--primary" href={resolve('contact/')}>Contact Us</a>
          </p>
        </div>
      </div>
    </div>
  </div>
</section>

<style>
  .timeline li { display: grid; grid-template-columns: 4.5rem minmax(0, 1fr); gap: 1rem; }
  .timeline li + li { margin-top: 1rem; }
  .timeline__year { font-weight: 600; font-variant-numeric: tabular-nums; }
  .cta { margin-top: 2.5rem; }
</style>
