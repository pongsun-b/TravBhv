<script>
  import { asset, resolve } from '$app/paths';
  import { site } from '#lib/data/site.js';
  import { researchNotes } from '#lib/data/news.js';
  import { researchIntro, facultyInterests, walkAccessMethod, ptaNote } from '#lib/data/research.js';
  import PageHead from '#lib/components/PageHead.svelte';
  import Toc from '#lib/components/Toc.svelte';
  import SectionHead from '#lib/components/SectionHead.svelte';
  import WorkList from '#lib/components/WorkList.svelte';
  import NoteList from '#lib/components/NoteList.svelte';

  /* One list feeds both the Toc and the section ids, so the two cannot drift apart. */
  const sections = {
    areas: { id: 'research-areas', label: 'Research areas' },
    method: { id: 'how-the-walk-access-map-is-built', label: 'How the walk-access map is built' },
    faculty: { id: 'faculty-research', label: 'Faculty research' },
    articles: { id: 'articles', label: 'Articles' }
  };
</script>

<svelte:head>
  <title>Research · TBRG</title>
  <meta
    name="description"
    content="Research overview of the Travel Behavior Research Group: transportation engineering, travel behavior surveys and analysis, transportation planning, and walk access to rail stations in Bangkok."
  />
</svelte:head>

<PageHead title="Research overview" lede={researchIntro.lede} />
<Toc items={Object.values(sections)} />

<section class="section">
  <div class="wrap">
    <div class="split">
      <div>
        <h2 id={sections.areas.id}>{sections.areas.label}</h2>
        <WorkList stack />
      </div>
      <figure class="figure">
        <img
          src={asset('media/research-venn.png')}
          width="975"
          height="742"
          alt="Diagram of the group's working vocabulary, showing where transportation engineering, travel behavior analysis, and transportation planning overlap."
          loading="lazy"
        />
        <figcaption>The methods the group works with. Each project uses some of them.</figcaption>
      </figure>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead
      id={sections.method.id}
      title={sections.method.label}
      action={{ label: 'Open the walk-access map', href: 'access/' }}
    />
    <dl class="defs">
      {#each walkAccessMethod as item (item.term)}
        <div>
          <dt>{item.term}</dt>
          <dd>{item.detail}</dd>
        </div>
      {/each}
    </dl>
    <p class="aside">{ptaNote}</p>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="split">
      <div class="prose">
        <h2 id={sections.faculty.id}>{sections.faculty.label}</h2>
        <p>
          The research interests of Asst. Prof. Pongsun Bunditsakulchai, as listed on the
          department staff page. They underlie the group's teaching and supervision.
        </p>
      </div>
      <ul class="bullets">
        {#each facultyInterests as interest (interest)}
          <li>{interest}</li>
        {/each}
      </ul>
    </div>
    <p class="aside">
      Published papers also cover mass-transit ridership and land use in Bangkok, electric
      vehicle adoption, car-sharing scenarios, and related economic work. See
      <a href={resolve('publications/')}>publications</a> or
      <a href={site.contact.scholar} target="_blank" rel="noopener noreferrer">Google Scholar</a>.
    </p>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead
      id={sections.articles.id}
      title={sections.articles.label}
      action={{ label: 'Read the articles', href: 'notes/' }}
    />
    <NoteList items={researchNotes} level={3} />
  </div>
</section>
