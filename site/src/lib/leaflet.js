/*
 * Shared Leaflet setup for the project maps. Leaflet touches `window` on import,
 * so it is loaded in the browser only; the pages themselves are prerendered.
 */
import 'leaflet/dist/leaflet.css';

export const loadLeaflet = () => import('leaflet').then((m) => m.default);

/*
 * OpenStreetMap's own tiles need no API key (CARTO's now do, and serve
 * "API KEY REQUIRED" tiles without one). Give the map container the class
 * `basemap-muted` to grey the tiles and invert them in dark mode; see app.css.
 */
export function addBasemap(L, map) {
  return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);
}

/* Thailand, for fitting a national map. */
export const THAILAND = [
  [5.6, 97.3],
  [20.5, 105.7]
];
