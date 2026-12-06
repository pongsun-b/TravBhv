/*
 * Shared Leaflet setup for the project maps. Leaflet touches `window` on import,
 * so it is loaded in the browser only; the pages themselves are prerendered.
 *
 * Types come from @types/leaflet. In components, type the namespace as
 * `typeof import('leaflet')`, a map as `import('leaflet').Map` and a layer as
 * `import('leaflet').Layer` (or the narrower Marker, GeoJSON, TileLayer).
 */
import 'leaflet/dist/leaflet.css';

/*
 * Leaflet's package has no ES module entry, so Vite serves its CommonJS build and
 * the namespace arrives as the default export. TypeScript types it the same way.
 */
/** @returns {Promise<typeof import('leaflet')>} */
export const loadLeaflet = () => import('leaflet').then((m) => m.default);

/*
 * OpenStreetMap's own tiles need no API key (CARTO's now do, and serve
 * "API KEY REQUIRED" tiles without one). Give the map container the class
 * `basemap-muted` to grey the tiles and invert them in dark mode; see app.css.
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

/* Thailand, for fitting a national map. */
/** @type {[[number, number], [number, number]]} south-west and north-east corners as [lat, lon] */
export const THAILAND = [
  [5.6, 97.3],
  [20.5, 105.7]
];
