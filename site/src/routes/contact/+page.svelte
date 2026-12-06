<script>
  import { site } from '#lib/data/site.js';
  import PageHead from '#lib/components/PageHead.svelte';
  import InquiryForm from '#lib/components/InquiryForm.svelte';

  const { contact } = site;
  /* The last address line is the office. Post shows the lines above it, so the office does not repeat. */
  const office = contact.address.at(-1);
  const post = contact.address.slice(0, -1);
</script>

<svelte:head>
  <title>Contact Us · TBRG</title>
  <meta
    name="description"
    content="Contact TBRG, the Travel Behavior Research Group at Chulalongkorn University. Data access, collaboration, graduate study, and media inquiries."
  />
</svelte:head>

<PageHead
  title="Contact Us"
  lede="Ask about data, collaboration, graduate study or media. A person answers every message."
/>

<section class="section">
  <div class="wrap contact">
    <div>
      <InquiryForm email={contact.email} source="/contact/" />
    </div>

    <aside class="contact-aside">
      <h2>Direct contact</h2>
      <dl class="facts facts--narrow">
        <div>
          <dt>Email</dt>
          <dd><a href="mailto:{contact.email}">{contact.email}</a></dd>
        </div>
        <div>
          <dt>Phone</dt>
          <dd><a href="tel:{contact.phone.replace(/-/g, '')}">{contact.phone}</a></dd>
        </div>
        <div>
          <dt>Office</dt>
          <dd>{office}</dd>
        </div>
        <div>
          <dt>Post</dt>
          <dd>
            {#each post as line, i (i)}{line}{#if i < post.length - 1}<br />{/if}{/each}
          </dd>
        </div>
      </dl>
      <p><a href={contact.mapUrl} target="_blank" rel="noopener noreferrer">Find on the map</a></p>
    </aside>
  </div>
</section>

<style>
  /* The form, then the direct contact details; side by side from 56rem. */
  .contact {
    display: grid;
    gap: 3rem;
  }
  .contact-aside > * + * {
    margin-top: 1rem;
  }
  .contact-aside h2 {
    font-size: 1.25rem;
    line-height: 1.3;
  }

  @container (min-width: 56rem) {
    .contact {
      grid-template-columns: minmax(0, 65fr) minmax(0, 35fr);
      gap: 4rem;
    }
  }
</style>
