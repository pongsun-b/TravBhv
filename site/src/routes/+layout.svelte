<script>
  // Tokens first, then the base layer, then the two self-hosted typefaces (SIL OFL 1.1).
  // The Thai files carry a unicode-range, so the Thai faces load only on pages with Thai text.
  import '#lib/tokens.css';
  import '../app.css';
  import '@fontsource-variable/ibm-plex-sans/wght.css';
  import '@fontsource/ibm-plex-sans-thai/400.css';
  import '@fontsource/ibm-plex-sans-thai/500.css';
  import '@fontsource/ibm-plex-sans-thai/600.css';

  import { onMount } from 'svelte';
  import Header from '#lib/components/Header.svelte';
  import Footer from '#lib/components/Footer.svelte';

  let { children } = $props();

  // Safari on iPhone shows the :active press effect only once the page listens for touches.
  onMount(() => {
    const noop = () => {};
    document.addEventListener('touchstart', noop, { passive: true });
    return () => document.removeEventListener('touchstart', noop);
  });
</script>

<a class="skip-link" href="#main">Skip to content</a>

<Header />

<main id="main">
  {@render children()}
</main>

<Footer />
