<script>
  import { asset, resolve } from '$app/paths';
  import { featured, currentProjects } from '#lib/data/projects.js';
  import { alumni } from '#lib/data/people.js';
  import PageHead from '#lib/components/PageHead.svelte';
  import SectionHead from '#lib/components/SectionHead.svelte';
</script>

<svelte:head>
  <title>Projects · TBRG</title>
  <meta
    name="description"
    content="Current and completed research at the Travel Behavior Research Group: travel behavior surveys, mobile data analysis and planning tools for Bangkok and Thailand."
  />
</svelte:head>

<PageHead
  title="Projects"
  lede="Our work covers travel behavior surveys, mobile data analysis and planning tools for Bangkok and Thailand. Each thesis below is listed with its researcher; current topics belong to the group's active students."
/>

<section class="section">
  <div class="wrap">
    <SectionHead title="Featured projects" />
    <div class="featured">
      {#each featured as item (item.title)}
        <article class="panel on-surface">
          {#if item.image}
            <img
              src={asset(item.image)}
              width="1920"
              height="1080"
              alt={item.imageAlt}
              loading="lazy"
            />
          {/if}
          <h3>{item.title}</h3>
          <p>{item.summary}</p>
          <p class="actions">
            <a class="btn" href={resolve(item.link.href)}>{item.link.label}</a>
          </p>
        </article>
      {/each}
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead title="Current research" />
    <ul class="items items--grid">
      {#each currentProjects as project (project.name)}
        <li>
          <h3>{project.title}</h3>
          <p class="meta">{project.name}</p>
        </li>
      {/each}
    </ul>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead title="Completed theses" />
    <ul class="items items--grid">
      {#each alumni as person (person.name)}
        <li>
          <h3>{person.thesis}</h3>
          <p class="meta">{person.name}. Graduated {person.year}</p>
          {#if person.report}
            <p>
              <a href={person.report} target="_blank" rel="noopener noreferrer">Thesis report</a>
            </p>
          {/if}
        </li>
      {/each}
    </ul>
  </div>
</section>

<style>
  .featured { display: grid; gap: 1.5rem; }
  .featured img { width: 100%; margin-bottom: 1.5rem; border-radius: 4px; }

  @container (min-width: 48rem) {
    .featured { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    /* With three projects, the first (the one with the image) spans two rows and the two text
       panels stack beside it. */
    .featured > :first-child:nth-last-child(3) { grid-row: span 2; }
  }
</style>
