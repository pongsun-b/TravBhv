/*
 * Shared Leaflet setup for the project maps. Leaflet touches `window` on import,
 * so it is loaded in the browser only; the pages themselves are prerendered.
 *
 * Types come from @types/leaflet. In components, type the namespace as
 * `typeof import('leaflet')`, a map as `import('leaflet').Map` and a layer as
 * `import('leaflet').Layer` (or the narrower Marker, GeoJSON, TileLayer).
 */
import 'leaflet/dist/leaflet.css';
import './leaflet.css';
import { untrack } from 'svelte';
import { prefersReducedMotion } from 'svelte/motion';

/*
 * Leaflet's package has no ES module entry, so Vite serves its CommonJS build and
 * the namespace arrives as the default export. TypeScript types it the same way.
 */
/** @returns {Promise<typeof import('leaflet')>} */
export const loadLeaflet = () => import('leaflet').then((m) => m.default);

/*
 * OpenStreetMap's own tiles need no API key (CARTO's now do, and serve
 * "API KEY REQUIRED" tiles without one). Give the map container the class
 * `basemap-muted` to grey the tiles and invert them in dark mode; see leaflet.css.
 */
/**
 * @param {typeof import('leaflet')} L the namespace from loadLeaflet()
 * @param {import('leaflet').Map} map
 * @returns {import('leaflet').TileLayer}
 */
export function addBasemap(L, map) {
  return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
}

/*
 * Tooltip content that always shows as text. Leaflet writes a string into innerHTML,
 * so a road name with markup in a future GeoJSON export would render as markup; a text
 * node cannot. Pass the result to bindTooltip: Leaflet calls it when the tooltip opens,
 * so the node is made only then. Leaflet appends any DOM node, but its types name only
 * HTMLElement, hence the cast.
 */
/**
 * @param {string} text
 * @returns {() => HTMLElement}
 */
export const tooltipText = (text) => () =>
  /** @type {HTMLElement} */ (/** @type {unknown} */ (document.createTextNode(text)));

/*
 * The canvas renderer cannot read CSS variables, so map code reads a token's value
 * here and draws again when the theme changes (see onThemeChange).
 */
/** @param {string} name a custom property such as '--text' */
export const cssColor = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/**
 * Calls `redraw` whenever the theme toggle switches data-theme on <html>.
 * @param {() => void} redraw
 * @returns {() => void} stops watching
 */
export function onThemeChange(redraw) {
  const observer = new MutationObserver(redraw);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

/*
 * Options for flyTo and flyToBounds: a short move, or a jump when the reader asks for
 * reduced motion. The setting is read at call time and untracked, so an effect that
 * moves the map does not run again when it changes. Leaflet stops a move on drag or
 * wheel input.
 */
/** @returns {{ duration: number, animate: boolean }} */
export const flight = () => ({ duration: 0.45, animate: !untrack(() => prefersReducedMotion.current) });

/* Thailand, for fitting a national map. */
/** @type {[[number, number], [number, number]]} south-west and north-east corners as [lat, lon] */
export const THAILAND = [
  [5.6, 97.3],
  [20.5, 105.7]
];
