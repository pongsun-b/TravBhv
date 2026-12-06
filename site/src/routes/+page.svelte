<script>
  import { resolve, asset } from '$app/paths';
  import { site } from '#lib/data/site.js';
  import { researchNotes } from '#lib/data/news.js';
  import { faculty, students } from '#lib/data/people.js';
  import { featured } from '#lib/data/projects.js';
  import { publications } from '#lib/data/publications.js';
  import { accessMeta } from '#lib/data/datasets.js';
  import SectionHead from '#lib/components/SectionHead.svelte';
  import WorkList from '#lib/components/WorkList.svelte';
  import NoteList from '#lib/components/NoteList.svelte';

  let walk = featured[0];
  let notes = researchNotes.slice(0, 3);
  let pubTotal = publications.reduce((n, g) => n + g.items.length, 0);

  let latest = publications
    .flatMap((g) => g.items)
    .filter((p) => p.href)
    .slice(0, 3);

  const stats = [
    { value: accessMeta.stations, label: 'urban-rail stations mapped' },
    { value: students.length, label: 'graduate researchers' },
    { value: pubTotal, label: 'papers and chapters' },
    { value: '3.6 to 4.5', label: 'km/h walk speeds modeled' }
  ];

  /** Who each set of links is for, and where to go first. */
  const routes = /** @satisfies {{ who: string, links: { label: string, href: import('$app/types').Path }[] }[]} */ ([
    {
      who: 'Researchers',
      links: [
        { label: 'Publications', href: 'publications/' },
        { label: 'Data', href: 'data/' }
      ]
    },
    {
      who: 'Prospective students',
      links: [
        { label: 'People', href: 'people/' },
        { label: 'Contact Us', href: 'contact/' }
      ]
    },
    {
      who: 'Agencies and industry',
      links: [
        { label: 'Projects', href: 'projects/' },
        { label: 'Contact Us', href: 'contact/' }
      ]
    },
    {
      who: 'Everyone',
      links: [
        { label: 'Walk-access Map', href: 'access/' },
        { label: 'Mode-choice Simulator', href: 'simulator/' }
      ]
    }
  ]);

  const tools = /** @satisfies {{ title: string, body: string, href: import('$app/types').Path, cta: string }[]} */ ([
    {
      title: 'Walk access to urban rail',
      body: 'Pan and zoom the map, change the walking speed, and see how quickly reach drops beyond 15 minutes.',
      href: 'access/',
      cta: 'Open the walk-access map'
    },
    {
      title: 'Mode-choice Simulator',
      body: "Set the trip distance, the walk to the station, the weather and the value of time. Then watch each mode's share of trips change: rail, bus, motorcycle taxi, car and walking.",
      href: 'simulator/',
      cta: 'Open the simulator'
    }
  ]);
</script>

<svelte:head>
  <title>TBRG · Travel Behavior Research Group</title>
  <meta
    name="description"
    content="TBRG studies how people in Bangkok choose to travel and what those choices mean for transport systems, planning and policy."
  />
</svelte:head>

<section class="hero on-surface">
  <div class="wrap hero__in">
    <div>
      <h1>Travel behavior research for Bangkok</h1>
      <p class="hero__affil">
        {site.fullName}, {site.affiliation.dept}, {site.affiliation.university}
      </p>
      <p class="lede">
        We study how people choose to travel, and what those choices mean for the city and its
        transport systems.
      </p>
      <p class="actions">
        <a class="btn btn--primary" href={resolve('research/')}>Explore the research</a>
        <a class="btn" href={resolve('access/')}>Open the walk-access map</a>
      </p>
    </div>

    {#if walk.image}
      <figure>
        <img
          src={asset(walk.image)}
          width="1920"
          height="1080"
          alt={walk.imageAlt}
          fetchpriority="high"
        />
        <figcaption>Areas within a 5, 10 and 15 minute walk of a rail station exit, at 4.0 km/h.</figcaption>
      </figure>
    {/if}
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead title="Where to start" />
    <ul class="routes">
      {#each routes as route (route.who)}
        <li>
          <h3>{route.who}</h3>
          <ul>
            {#each route.links as link (link.href)}
              <li><a href={resolve(link.href)}>{link.label}</a></li>
            {/each}
          </ul>
        </li>
      {/each}
    </ul>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead title="Two tools to try" />
    <div class="tools">
      {#each tools as tool (tool.href)}
        <article class="panel on-surface">
          <h3>{tool.title}</h3>
          <p>{tool.body}</p>
          <p class="actions"><a class="btn" href={resolve(tool.href)}>{tool.cta}</a></p>
        </article>
      {/each}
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
    <dl class="stats">
      {#each stats as stat (stat.label)}
        <div>
          <dt>{stat.value}</dt>
          <dd>{stat.label}</dd>
        </div>
      {/each}
    </dl>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead title="Latest papers" action={{ label: 'All publications', href: 'publications/' }} />
    <ul class="papers">
      {#each latest as paper (paper.title)}
        <li>
          <h3>{paper.title}</h3>
          <p class="meta">{paper.authors}</p>
          <p class="meta">
            <a href={paper.href} target="_blank" rel="noopener noreferrer">{paper.ref}</a>
          </p>
        </li>
      {/each}
    </ul>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead title="People" action={{ label: 'All people', href: 'people/' }} />
    <div class="home-people">
      <article class="lead">
        <img
          class="portrait"
          src={asset(faculty.photo)}
          width="512"
          height="512"
          alt={faculty.name}
          loading="lazy"
        />
        <div>
          <h3>{faculty.name}</h3>
          <p>{faculty.role}</p>
          <p><a href="mailto:{faculty.email}">{faculty.email}</a></p>
        </div>
      </article>
      <div>
        <p>
          The work on this site comes from eight current graduate researchers and six completed
          theses. Their topics include trip origins and destinations estimated from mobile data, bus
          service quality, and flood exposure on the transit network.
        </p>
        <p class="actions"><a class="btn" href={resolve('people/')}>Meet the group</a></p>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead title="Articles" action={{ label: 'Read the articles', href: 'notes/' }} />
    <NoteList items={notes} layout="columns" />
  </div>
</section>

<style>
  .hero { padding-block: clamp(2.75rem, 6vw, 4.5rem); }
  .hero__in { display: grid; gap: 2.5rem 3.5rem; align-items: center; }
  .hero__affil { margin-top: 0.75rem; font-size: 1.25rem; line-height: 1.4; }
  .hero__affil + .lede { margin-top: 2rem; }
  .hero figure img { width: 100%; border-radius: 4px; }

  .routes { display: grid; gap: 2rem 2.5rem; }
  .routes h3 { margin-bottom: 0.4rem; }
  .routes a { display: inline-block; padding-block: 0.3rem; }

  .tools { display: grid; gap: 1.5rem; }

  .papers { display: grid; gap: 1.75rem; }
  .papers h3 { max-width: 46rem; text-wrap: pretty; }
  .papers .meta { margin-top: 0.35rem; max-width: 46rem; }

  .home-people { display: grid; gap: 2rem 3.5rem; align-items: start; }
  .lead { display: flex; flex-wrap: wrap; align-items: center; gap: 1.25rem; }

  @container (min-width: 30rem) {
    .routes { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @container (min-width: 72rem) {
    .routes { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  }
  @container (min-width: 48rem) {
    .tools, .home-people { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  @container (min-width: 58rem) {
    .hero__in { grid-template-columns: minmax(0, 6fr) minmax(0, 5fr); }
  }
  /* On a phone the two opening buttons wrap onto two lines, and both then take the full width. */
  @container (max-width: 29.99rem) {
    .hero .actions .btn { flex: 1 1 100%; }
  }
</style>
