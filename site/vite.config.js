import { sveltekit } from '@sveltejs/kit/vite';
import adapter from '@sveltejs/adapter-static';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [
    // SvelteKit 3 takes its configuration here; svelte.config.js is no longer read.
    sveltekit({
      preprocess: vitePreprocess(),
      // Static output: every route is prerendered to its own folder so the site
      // can be dropped on GitHub Pages, Netlify, S3, or opened straight from disk.
      adapter: adapter({
        pages: 'build',
        assets: 'build',
        // All routes are prerendered; the fallback only supplies a styled 404 page.
        fallback: '404.html',
        precompress: false,
        strict: false
      }),
      // Relative asset paths keep the prerendered build portable across subpaths.
      paths: { relative: true },
      // `trailingSlash` is declared as a page option in src/routes/+layout.svelte.
      prerender: { entries: ['*'], handleHttpError: 'warn' }
    })
  ],
  ssr: {
    // The per-icon files of @carbon/icons are ESM .js files in a package without "type": "module".
    // Bundling them means Node never has to load them on its own during prerendering.
    noExternal: ['@carbon/icons']
  },
  build: {
    // Keep font files as separate files. Vite would otherwise inline the small Thai package
    // subsets as base64 into the global stylesheet, and every page would download them.
    assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined)
  }
});
