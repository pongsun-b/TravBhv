<script>
  /* The site footer, charcoal in both themes (prototype full.mjs L606 to 614, site.css L293 to 303). */
  import { page } from '$app/state';
  import { resolve, asset } from '$app/paths';
  import { site } from '#lib/data/site.js';
  import { ariaCurrent } from '#lib/nav.js';
  import Logo from '#lib/components/Logo.svelte';

  const year = new Date().getFullYear();
  const { affiliation, contact } = site;
</script>

<footer class="site-footer on-surface">
  <div class="wrap">
    <div class="footer__grid">
      <div>
        <a class="footer__logo" href={resolve('/')} aria-label="{site.name}, home">
          <Logo variant="stacked" height={30} />
        </a>
        <p>
          {site.fullName}<br />
          <a href={affiliation.deptUrl} target="_blank" rel="noopener noreferrer">{affiliation.dept}</a><br />
          <a href={affiliation.universityUrl} target="_blank" rel="noopener noreferrer">{affiliation.university}</a>
        </p>
      </div>

      <div>
        <h2>Address</h2>
        <p>
          {#each contact.address as line, i (i)}{line}{#if i < contact.address.length - 1}<br />{/if}{/each}
        </p>
        <p><a href={contact.mapUrl} target="_blank" rel="noopener noreferrer">Find on the map</a></p>
      </div>

      <div>
        <h2>Contact</h2>
        <p>
          <a href="mailto:{contact.email}">{contact.email}</a><br />
          <a href="tel:{contact.phone.replace(/-/g, '')}">{contact.phone}</a><br />
          <a href={contact.scholar} target="_blank" rel="noopener noreferrer">Google Scholar</a>
        </p>
        <a class="footer__dept" href={affiliation.deptUrl} target="_blank" rel="noopener noreferrer">
          <img
            src={asset('media/chula-civil-engineering.png')}
            width="751"
            height="105"
            loading="lazy"
            alt="Department of Civil Engineering, Faculty of Engineering, Chulalongkorn University"
          />
        </a>
      </div>
    </div>

    {#if site.footerNav.length > 0}
      <nav class="footer__nav" aria-label="Footer">
        {#each site.footerNav as link (link.href)}
          <a href={resolve(link.href)} aria-current={ariaCurrent(page.route.id, link.href)}>{link.label}</a>
        {/each}
      </nav>
    {/if}

    <p class="footer__legal">© {year} {site.fullName}</p>
  </div>
</footer>

<style>
  .site-footer {
    margin-top: var(--space-section);
    padding-block: 3.5rem 2.5rem;
  }
  /* Three columns at 834px, one at 390px. */
  .footer__grid {
    display: grid;
    gap: 2.5rem;
    grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
  }
  .footer__grid h2 {
    margin: 0 0 0.4rem;
    font-size: 1.125rem;
    line-height: 1.4;
    font-weight: 600;
  }
  .footer__grid p {
    margin: 0;
    max-width: 40rem;
  }
  .footer__grid p + p {
    margin-top: 0.6rem;
  }
  .footer__logo {
    display: inline-block;
    margin-bottom: 1rem;
    text-decoration: none;
  }
  /* The department image is a navy band with white text and needs no box on charcoal. It renders at 20rem,
     or the column width when that is narrower, as the prototype's min(100%, 20rem) does. A fixed width
     gives the lazy image its box before it loads: inside the shrink-to-fit link a percentage width has
     nothing to resolve against until then, so the box would stay 0 by 0 and the copyright line would drop
     when the image arrives. */
  .footer__dept {
    display: inline-block;
    margin-top: 1rem;
  }
  .footer__dept img {
    width: 20rem;
    max-width: 100%;
  }
  .footer__nav {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1.75rem;
    margin-top: 2.5rem;
  }
  .footer__nav a[aria-current] {
    font-weight: 600;
    text-decoration-thickness: 3px;
  }
  .footer__legal {
    max-width: none;
    margin-top: 1rem;
    font-size: 1rem;
    line-height: 1.5;
    color: var(--surface-text-2);
  }
  .footer__grid + .footer__legal {
    margin-top: 2.5rem;
  }
</style>
