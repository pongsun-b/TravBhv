<script>
  import { asset } from '$app/paths';
  import { faculty, students, alumni } from '#lib/data/people.js';
  import { site } from '#lib/data/site.js';
  import PageHead from '#lib/components/PageHead.svelte';
  import SectionHead from '#lib/components/SectionHead.svelte';
</script>

<svelte:head>
  <title>People · TBRG</title>
  <meta
    name="description"
    content="Faculty, current graduate researchers, and alumni of the Travel Behavior Research Group, Department of Civil Engineering, Chulalongkorn University."
  />
</svelte:head>

<PageHead
  title="People"
  lede="The group is based in the {site.affiliation.dept} at {site.affiliation.university}."
/>

<section class="section">
  <div class="wrap">
    <div class="faculty">
      <img class="portrait" src={asset(faculty.photo)} width="512" height="512" alt={faculty.name} />
      <div class="faculty__body">
        <h2>{faculty.name}</h2>
        <p class="faculty__thai" lang="th">{faculty.nameThai}</p>
        <p class="faculty__role">{faculty.role}</p>
        <p>{faculty.bio}</p>
        <dl class="facts">
          <div>
            <dt>Email</dt>
            <dd><a href="mailto:{faculty.email}">{faculty.email}</a></dd>
          </div>
          <div>
            <dt>Office</dt>
            <dd>{faculty.office}</dd>
          </div>
          <div>
            <dt>Phone</dt>
            <dd><a href="tel:{faculty.phone.replace(/-/g, '')}">{faculty.phone}</a></dd>
          </div>
          <div>
            <dt>Also</dt>
            <dd>{faculty.note}</dd>
          </div>
        </dl>
        <ul class="inline-links">
          {#each faculty.links as link (link.href)}
            <li><a href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</a></li>
          {/each}
        </ul>
        <h3>Degrees</h3>
        <ul class="bullets">
          {#each faculty.degrees as degree (degree)}
            <li>{degree}</li>
          {/each}
        </ul>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead title="Graduate researchers" />
    <div class="people">
      {#each students as person (person.name)}
        <article>
          <img
            class="portrait"
            src={asset(person.photo)}
            width="533"
            height="800"
            alt={person.name}
            loading="lazy"
          />
          <h3>{person.name}</h3>
          <p>{person.research}</p>
          <p><a href="mailto:{person.email}">{person.email}</a></p>
        </article>
      {/each}
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <SectionHead title="Alumni" />
    <ul class="items items--grid">
      {#each alumni as person (person.name)}
        <li>
          <h3>{person.name}</h3>
          <p class="meta">Graduated {person.year}</p>
          <p>{person.thesis}</p>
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
  .faculty { display: grid; gap: 2rem 3.5rem; }
  /* The square faculty photo is cropped to 4:5 to match the student portraits. */
  .faculty .portrait, .people .portrait { width: 100%; height: auto; aspect-ratio: 4 / 5; }
  .faculty .portrait { max-width: 17rem; }
  .faculty__body > * + * { margin-top: 1rem; }
  .faculty__thai { font-size: 1.375rem; line-height: 1.45; font-weight: 400; }
  .faculty__role { color: var(--text-2); }

  /* Columns wide enough to keep an email address on one line. */
  .people { display: grid; gap: 2.5rem 2rem; grid-template-columns: repeat(auto-fill, minmax(min(16rem, 100%), 1fr)); }
  .people article { display: grid; gap: 0.4rem; align-content: start; }
  .people .portrait { margin-bottom: 0.5rem; }
  .people a { overflow-wrap: anywhere; }

  @container (min-width: 48rem) {
    .faculty { grid-template-columns: minmax(0, 17rem) minmax(0, 1fr); }
  }
</style>
