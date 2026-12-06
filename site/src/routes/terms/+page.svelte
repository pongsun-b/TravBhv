<script>
  /*
   * Terms and Conditions: a draft for the group lead to approve before the redesign reaches main.
   * Each section restates something the site already says; it adds no liability, governing-law or
   * privacy-law text. Map limits, the dataset citation and the data policy are read from the data
   * modules, so this page changes with them.
   */
  import { site } from '#lib/data/site.js';
  import { dataset, dataPolicy } from '#lib/data/datasets.js';
  import { walkAccessMethod } from '#lib/data/research.js';
  import PageHead from '#lib/components/PageHead.svelte';
  import Toc from '#lib/components/Toc.svelte';

  /* One list feeds both the Toc and the section ids, so the two cannot drift apart. */
  const sections = {
    about: { id: 'about-this-site', label: 'About this site' },
    license: { id: 'code-license', label: 'Code license' },
    map: { id: 'map-data', label: 'Map data' },
    research: { id: 'research-data-and-citation', label: 'Research data and citation' },
    mapLimits: { id: 'limits-of-the-map', label: 'Limits of the map' },
    simLimits: { id: 'limits-of-the-simulator', label: 'Limits of the simulator' },
    inquiries: { id: 'inquiries', label: 'Inquiries' },
    contact: { id: 'contact', label: 'Contact' }
  };

  const { affiliation, contact } = site;
  const mapLimits = walkAccessMethod.find((m) => m.term === 'Limits')?.detail ?? '';

  /* The copyright lines of the MIT License in the LICENSE file at the repository root, one level
     above site/. They are copied here because reading ../LICENSE would cross the Vite root, and the
     Docker dev container syncs ./site only. Keep them in step with that file. */
  const copyright = ['Copyright (c) 2026 Pongsun Bunditsakulchai', 'Copyright (c) 2019 CAM Group'];
</script>

<svelte:head>
  <title>Terms and Conditions · TBRG</title>
  <meta
    name="description"
    content="Draft terms for the TBRG website: code license, map data, research data and citation, the limits of the map and the simulator, and inquiries."
  />
</svelte:head>

<PageHead
  title="Terms and Conditions"
  lede="This page is a draft for the group lead to approve. Each section restates something the site already says."
/>
<Toc items={Object.values(sections)} />

<section class="section">
  <div class="wrap">
    <div class="prose">
      <h2 id={sections.about.id}>{sections.about.label}</h2>
      <p>
        This is the website of the {site.fullName} ({site.name}), based in the {affiliation.dept} at
        {affiliation.university}.
      </p>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="prose">
      <h2 id={sections.license.id}>{sections.license.label}</h2>
      <p>The code of this site is released under the MIT License.</p>
      <ul class="bullets">
        {#each copyright as line (line)}
          <li>{line}</li>
        {/each}
      </ul>
      <p>The full license text is in the LICENSE file of the site's repository.</p>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="prose">
      <h2 id={sections.map.id}>{sections.map.label}</h2>
      <p>
        The walk-access layers are built from OpenStreetMap data under the ODbL license. Files are
        GeoJSON in the EPSG:4326 coordinate system. The copies on this site are simplified to about 55 m
        for display on the web. Full-resolution isochrones are available on request.
      </p>
      <p>Cite the map as: {dataset.citation}</p>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="prose">
      <h2 id={sections.research.id}>{sections.research.label}</h2>
      <p>
        We share research data when privacy and project agreements allow. Published files come with
        their license and a citation.
      </p>
    </div>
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

<section class="section">
  <div class="wrap">
    <div class="prose">
      <h2 id={sections.mapLimits.id}>{sections.mapLimits.label}</h2>
      <p>{mapLimits}</p>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="prose">
      <h2 id={sections.simLimits.id}>{sections.simLimits.label}</h2>
      <p>
        The Mode-choice Simulator is illustrative. Its coefficients, fares, speeds and value-of-time
        levels are set by hand to be plausible for Bangkok. No survey data went into them, and the
        results are not a forecast.
      </p>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="prose">
      <h2 id={sections.inquiries.id}>{sections.inquiries.label}</h2>
      <p>
        The contact form asks what your message is about, your name, your email address and your
        message. For data access it also asks for your affiliation and your intended use. For other
        topics you can add your organization.
      </p>
      <p>
        The public site is served as static files, so the form sends and stores nothing. It shows you
        the finished email, and you send it from your own email app.
      </p>
      <p>
        When the site runs with the group's inquiry ledger, each inquiry is recorded with what you
        entered, a timestamp and the page it came from. Only that mode asks you to confirm this
        sentence before sending: “I agree that TBRG may store this inquiry and contact me about
        it.”
      </p>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="prose">
      <h2 id={sections.contact.id}>{sections.contact.label}</h2>
      <p>
        {#each contact.address as line, i (i)}{line}{#if i < contact.address.length - 1}<br />{/if}{/each}
      </p>
      <p>
        <a href="mailto:{contact.email}">{contact.email}</a><br />
        <a href="tel:{contact.phone.replace(/-/g, '')}">{contact.phone}</a>
      </p>
    </div>
  </div>
</section>
