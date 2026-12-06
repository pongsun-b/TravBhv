<script>
  /**
   * National map of PER stations and DOH road sections. Thailand is split into
   * the project's station groups (sections); pick one to zoom to it and filter
   * the list. Three layers: stations by online rate, road shapes by class, and
   * a traffic heatmap of the same roads by volume. Data comes from two GeoJSON
   * files in static/geo/holiday/, so the real exports replace the placeholders
   * without code changes.
   */
  import { onMount } from 'svelte';
  import { asset } from '$app/paths';
  import { loadLeaflet, addBasemap, THAILAND } from '#lib/leaflet.js';
  import { onlineBands, volumeBands, roadClasses, sectionYears } from '#lib/data/holiday-traffic.js';

  /** @typedef {import('#lib/data/holiday-traffic.js').OnlineBand} OnlineBand */

  /*
   * Feature properties in static/geo/holiday/. `online` maps a year to the
   * [inbound, outbound] online rate in percent; either side can be null.
   */
  /** @typedef {{ id: string, group: number, route: string, reference: boolean, online?: Record<string, [number | null, number | null]> }} StationProps */
  /** @typedef {{ id: string, route: string, cls: number, name: string, km_from: number, km_to: number, length_km: number, group: number, volume: number }} SectionProps */
  /** @typedef {import('geojson').Feature<import('geojson').Point, StationProps>} StationFeature */
  /** @typedef {import('geojson').Feature<import('geojson').LineString, SectionProps>} SectionFeature */
  /** @typedef {import('geojson').FeatureCollection<import('geojson').Point, StationProps>} StationCollection */
  /** @typedef {import('geojson').FeatureCollection<import('geojson').LineString, SectionProps>} SectionCollection */

  /*
   * Leaflet hands the GeoJSON options on to every path it draws, so path options
   * such as `renderer` work here too, but @types/leaflet leaves them out.
   */
  /** @typedef {import('leaflet').GeoJSONOptions<SectionProps> & import('leaflet').PathOptions} SectionLayerOptions */

  const NO_DATA = { label: 'No data', color: '#8a8f8c' };
  const volumeBreaks = [5000, 20000, 60000, 120000];

  let year = $state('all');
  let direction = $state('both'); // both | in | out
  let group = $state(/** @type {'all' | number} */ ('all'));
  let showStations = $state(true);
  let showRoads = $state(true);
  let showHeat = $state(false);
  let query = $state('');
  let roadNo = $state('all');
  let picked = $state(/** @type {SectionFeature | null} */ (null));

  // Cast the initial values: an annotated null would narrow to null in the top-level $derived below.
  let stationFc = $state(/** @type {StationCollection | null} */ (null));
  let sectionFc = $state(/** @type {SectionCollection | null} */ (null));
  let status = $state('loading');

  /* ------------------------------------------------------------ derived data */

  /**
   * @param {StationProps} props
   * @returns {number | null} mean online rate for the chosen years and direction
   */
  function onlineFor(props) {
    const years = year === 'all' ? Object.keys(props.online ?? {}) : [year];
    const vals = [];
    for (const y of years) {
      const pair = props.online?.[y];
      if (!pair) continue;
      if (direction !== 'out' && pair[0] != null) vals.push(pair[0]);
      if (direction !== 'in' && pair[1] != null) vals.push(pair[1]);
    }
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  }

  /* The last band starts at 0, so find always matches a rate. */
  /** @param {number | null} pct */
  const bandOf = (pct) => (pct == null ? NO_DATA : /** @type {OnlineBand} */ (onlineBands.find((b) => pct >= b.min)));
  /** @param {number} v vehicles per day */
  const volumeColor = (v) => volumeBands[volumeBreaks.filter((b) => v >= b).length].color;
  /** @param {SectionProps} props */
  const classOf = (props) => roadClasses[props.cls - 1] ?? roadClasses[3];

  const groups = $derived(
    stationFc ? [...new Set(stationFc.features.map((f) => f.properties.group))].sort((a, b) => a - b) : []
  );
  /** @param {StationFeature | SectionFeature} f */
  const inGroup = (f) => group === 'all' || f.properties.group === group;

  const stationsShown = $derived(
    stationFc ? stationFc.features.filter(inGroup).map((f) => ({ f, pct: onlineFor(f.properties) })) : []
  );

  const summary = $derived.by(() => {
    const rows = [...onlineBands, NO_DATA].map((b) => ({ ...b, n: 0 }));
    // bandOf always returns one of these rows, so find always matches.
    for (const s of stationsShown) /** @type {(typeof rows)[number]} */ (rows.find((r) => r.label === bandOf(s.pct).label)).n++;
    const max = Math.max(1, ...rows.map((r) => r.n));
    return rows.map((r) => ({ ...r, w: (r.n / max) * 100 }));
  });

  const sectionsInGroup = $derived(sectionFc ? sectionFc.features.filter(inGroup) : []);
  const roadNos = $derived(
    [...new Set(sectionsInGroup.map((f) => f.properties.route))].sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
  );
  const sectionList = $derived.by(() => {
    const q = query.trim().toLowerCase();
    return sectionsInGroup.filter(
      (f) =>
        (roadNo === 'all' || f.properties.route === roadNo) &&
        (!q || `${f.properties.route} ${f.properties.name} ${f.properties.id}`.toLowerCase().includes(q))
    );
  });
  const LIST_MAX = 150;

  /** @param {number} v kilometres */
  const km = (v) => `${Math.floor(v)}+${String(Math.round((v % 1) * 1000)).padStart(3, '0')}`;

  /*
   * Group buttons put white text on hsl(hue 55% l). A hue keeps l = 45% when that
   * gives 4.5:1 against white (WCAG AA for small text). Yellows, oranges, greens
   * and light blues fall short there, so they step darker half a point at a time until they
   * reach it. Channels are rounded to 8 bits, as the browser paints them.
   */
  /**
   * @param {number} h hue in degrees
   * @returns {string} lightness as a CSS percentage
   */
  function groupLightness(h) {
    /** @param {number} v an sRGB channel from 0 to 1 */
    const lin = (v) => {
      const c = Math.round(v * 255) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    };
    let l = 45;
    for (; l > 0; l -= 0.5) {
      const a = 0.55 * Math.min(l / 100, 1 - l / 100);
      /** @param {number} n */
      const channel = (n) => {
        const k = (n + h / 30) % 12;
        return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      };
      const lum = 0.2126 * lin(channel(0)) + 0.7152 * lin(channel(8)) + 0.0722 * lin(channel(4));
      if (1.05 / (lum + 0.05) >= 4.5) break;
    }
    return `${l}%`;
  }

  /* ---------------------------------------------------------------- map ---- */

  let el = $state(/** @type {HTMLElement | null} */ (null));
  /*
   * L, map and renderer are set together once Leaflet has loaded, and the
   * effects below use them only after status is 'ready'.
   */
  /** @type {import('leaflet').Map} */
  let map;
  /** @type {typeof import('leaflet')} */
  let L;
  /** @type {import('leaflet').Canvas} */
  let renderer;
  /** @type {import('leaflet').LayerGroup | null} */
  let stationLayer;
  /** @type {import('leaflet').GeoJSON | null} */
  let roadLayer;
  /** @type {import('leaflet').GeoJSON | null} */
  let heatLayer;
  /** @type {import('leaflet').GeoJSON | null} */
  let pickLayer;

  onMount(() => {
    let cancelled = false;
    Promise.all([
      loadLeaflet(),
      fetch(asset('geo/holiday/per-stations.geojson')).then((r) => r.json()),
      fetch(asset('geo/holiday/road-sections.geojson')).then((r) => r.json())
    ])
      .then(([lib, st, sec]) => {
        if (cancelled) return;
        L = lib;
        map = L.map(/** @type {HTMLElement} */ (el), { scrollWheelZoom: false, preferCanvas: true }).fitBounds(THAILAND);
        renderer = L.canvas({ padding: 0.3 });
        addBasemap(L, map);
        map.once('focus', () => map.scrollWheelZoom.enable());
        stationFc = st;
        sectionFc = sec;
        status = 'ready';
      })
      .catch(() => (status = 'error'));
    return () => {
      cancelled = true;
      map?.remove();
    };
  });

  /* Roads by class. Rebuilt when the group changes. */
  $effect(() => {
    if (status !== 'ready') return;
    const feats = sectionsInGroup;
    roadLayer?.remove();
    roadLayer = null;
    if (!showRoads) return;
    roadLayer = L.geoJSON(
      /** @type {SectionCollection} */ ({ type: 'FeatureCollection', features: feats }),
      /** @type {SectionLayerOptions} */ ({
        renderer,
        style: (/** @type {SectionFeature} */ f) => ({ color: classOf(f.properties).color, weight: f.properties.cls === 1 ? 2.6 : 1.6, opacity: 0.85 }),
        onEachFeature: (f, layer) =>
          layer.bindTooltip(`Route ${f.properties.route} · ${f.properties.name}`, { sticky: true })
      })
    ).addTo(map);
  });

  /* Traffic heatmap: the same roads, coloured and weighted by volume. */
  $effect(() => {
    if (status !== 'ready') return;
    const feats = sectionsInGroup;
    heatLayer?.remove();
    heatLayer = null;
    if (!showHeat) return;
    heatLayer = L.geoJSON(
      /** @type {SectionCollection} */ ({ type: 'FeatureCollection', features: feats }),
      /** @type {SectionLayerOptions} */ ({
        renderer,
        style: (/** @type {SectionFeature} */ f) => {
          const v = f.properties.volume;
          return { color: volumeColor(v), weight: 2 + Math.min(6, v / 20000), opacity: 0.9 };
        },
        onEachFeature: (f, layer) =>
          layer.bindTooltip(
            `Route ${f.properties.route} · ${f.properties.volume.toLocaleString('en-US')} veh/day`,
            { sticky: true }
          )
      })
    ).addTo(map);
  });

  /* Stations on top, recoloured whenever the year or direction changes. */
  $effect(() => {
    if (status !== 'ready') return;
    const rows = stationsShown;
    stationLayer?.remove();
    stationLayer = null;
    if (!showStations) return;
    stationLayer = L.layerGroup(
      rows.map(({ f, pct }) => {
        const [lon, lat] = f.geometry.coordinates;
        return L.circleMarker([lat, lon], {
          renderer,
          radius: 5,
          weight: 1.2,
          color: '#fff',
          fillColor: bandOf(pct).color,
          fillOpacity: 0.95
        }).bindTooltip(
          `${f.properties.id} · Route ${f.properties.route} · ${pct == null ? 'no data' : pct.toFixed(1) + '% online'}`
        );
      })
    ).addTo(map);
  });

  /* Zoom to the chosen group, or back to the whole country. */
  $effect(() => {
    if (status !== 'ready') return;
    const g = group;
    picked = null;
    roadNo = 'all';
    if (g === 'all') {
      map.flyToBounds(THAILAND, { duration: 0.6 });
      return;
    }
    // status is 'ready' only after stationFc is set.
    /** @type {import('leaflet').LatLngTuple[]} */
    const pts = /** @type {StationCollection} */ (stationFc).features.filter((f) => f.properties.group === g).map((f) => [f.geometry.coordinates[1], f.geometry.coordinates[0]]);
    if (pts.length) map.flyToBounds(L.latLngBounds(pts).pad(0.25), { duration: 0.6, maxZoom: 11 });
  });

  /* Highlight one road section from the list. */
  $effect(() => {
    if (status !== 'ready') return;
    pickLayer?.remove();
    pickLayer = null;
    if (!picked) return;
    pickLayer = L.geoJSON(picked, /** @type {SectionLayerOptions} */ ({ renderer, style: { color: '#111', weight: 7, opacity: 0.55 } })).addTo(map);
    pickLayer.bringToFront();
    stationLayer?.eachLayer((m) => /** @type {import('leaflet').CircleMarker} */ (m).bringToFront());
    map.flyToBounds(pickLayer.getBounds().pad(0.4), { duration: 0.6, maxZoom: 12 });
  });

  const counts = $derived({
    per: stationFc?.features.length ?? 0,
    routes: sectionFc ? new Set(sectionFc.features.map((f) => f.properties.route)).size : 0,
    sections: sectionFc?.features.length ?? 0
  });
</script>

<div class="rn">
  <header class="rn__bar">
    <h3>PER station &amp; road section map</h3>
    <div class="rn__layers" role="group" aria-label="Map layers">
      <button type="button" aria-pressed={showStations} onclick={() => (showStations = !showStations)}>● PER stations</button>
      <button type="button" aria-pressed={showRoads} onclick={() => (showRoads = !showRoads)}>— Road shapes</button>
      <button type="button" aria-pressed={showHeat} onclick={() => (showHeat = !showHeat)}>▤ Traffic heatmap</button>
    </div>
    <p class="rn__counts">
      PER <b>{counts.per}</b> · Routes <b>{counts.routes}</b> · Sections <b>{counts.sections.toLocaleString('en-US')}</b>
    </p>
  </header>

  <div class="rn__body">
    <aside class="rn__side">
      <div class="rn__filters">
        <label><span>Year</span>
          <select bind:value={year}>
            <option value="all">All years</option>
            {#each sectionYears as y (y)}<option value={String(y)}>{y}</option>{/each}
          </select>
        </label>
        <label><span>Direction</span>
          <select bind:value={direction}>
            <option value="both">Both</option>
            <option value="in">Inbound</option>
            <option value="out">Outbound</option>
          </select>
        </label>
      </div>

      <section>
        <h4>Sections</h4>
        <div class="rn__groups" role="group" aria-label="Station group">
          <button type="button" class="grp grp--all" aria-pressed={group === 'all'} onclick={() => (group = 'all')}>All</button>
          {#each groups as g (g)}
            <button type="button" class="grp" style:--h={(g * 47) % 360} style:--l={groupLightness((g * 47) % 360)} aria-pressed={group === g} onclick={() => (group = g)}>{g}</button>
          {/each}
        </div>
      </section>

      <section>
        <h4>Online % station summary</h4>
        <ul class="rn__summary">
          {#each summary as r (r.label)}
            <li>
              <i style:background={r.color}></i>
              <span>{r.label}</span>
              <span class="bar"><span style:width="{r.w}%" style:background={r.color}></span></span>
              <b>{r.n}</b>
            </li>
          {/each}
        </ul>
        <p class="rn__meta">{stationsShown.length} stations · {year === 'all' ? 'all years' : year} · {direction === 'both' ? 'both directions' : direction === 'in' ? 'inbound' : 'outbound'}</p>
      </section>

      <section class="rn__sections">
        <h4>Road sections reference</h4>
        <input type="search" bind:value={query} placeholder="Search route, section or name" aria-label="Search road sections" />
        <label class="rn__roadno"><span>Road no.</span>
          <select bind:value={roadNo}>
            <option value="all">All roads</option>
            {#each roadNos as r (r)}<option value={r}>Route {r}</option>{/each}
          </select>
        </label>
        <p class="rn__meta">{sectionList.length.toLocaleString('en-US')} of {sectionsInGroup.length.toLocaleString('en-US')} sections</p>
        <ul class="rn__list">
          {#each sectionList.slice(0, LIST_MAX) as f (f.properties.id)}
            <li class:on={picked === f}>
              <div class="rn__row">
                <span class="rn__rt">Rt.{f.properties.route}</span>
                <span class="mono">{f.properties.id}</span>
                <button type="button" onclick={() => (picked = f)}>Map</button>
              </div>
              <p>{f.properties.name}</p>
              <p class="rn__km mono">{km(f.properties.km_from)}–{km(f.properties.km_to)} · {f.properties.length_km.toFixed(2)} km</p>
            </li>
          {/each}
        </ul>
        {#if sectionList.length > LIST_MAX}
          <p class="rn__meta">Showing the first {LIST_MAX}. Search or pick a road to narrow the list.</p>
        {/if}
      </section>
    </aside>

    <div class="rn__map basemap-muted" bind:this={el} role="region" aria-label="Map of PER stations and road sections in Thailand">
      {#if status === 'loading'}<p class="rn__msg">Loading map…</p>{/if}
      {#if status === 'error'}<p class="rn__msg">The map could not load. Check the connection and reload.</p>{/if}
      <div class="rn__legend">
        {#if showStations}
          <h4>PER online %</h4>
          <ul>
            {#each [...onlineBands, NO_DATA] as b (b.label)}<li><i class="dot" style:background={b.color}></i>{b.label}</li>{/each}
          </ul>
        {/if}
        {#if showRoads}
          <h4>Road class</h4>
          <ul>
            {#each roadClasses as c (c.label)}<li><i class="ln" style:background={c.color}></i>{c.label}</li>{/each}
          </ul>
        {/if}
        {#if showHeat}
          <h4>Volume, veh/day</h4>
          <ul>
            {#each volumeBands as b (b.label)}<li><i class="ln ln--thick" style:background={b.color}></i>{b.label}</li>{/each}
          </ul>
        {/if}
      </div>
    </div>
  </div>
</div>

<style>
  .rn {
    border: 1px solid var(--line);
    border-radius: var(--r-surface);
    background: var(--surface);
    overflow: hidden;
  }

  .rn__bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-sm) var(--space-lg);
    padding: 0.6rem var(--space-md);
    border-bottom: 1px solid var(--line);
    background: var(--surface-2);
  }

  .rn__bar h3 {
    margin: 0;
    font-size: var(--fs-sm);
  }

  .rn__layers {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }

  .rn__layers button {
    font: inherit;
    font-size: var(--fs-caption);
    padding: 0.3rem 0.7rem;
    border-radius: var(--r-control);
    border: 1px solid var(--line-strong);
    background: var(--surface);
    color: var(--ink-2);
    cursor: pointer;
  }

  .rn__layers button[aria-pressed='true'] {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--paper);
  }

  .rn__counts {
    margin: 0 0 0 auto;
    font-family: var(--font-mono);
    font-size: var(--fs-caption);
    color: var(--muted);
  }

  .rn__counts b {
    color: var(--ink);
  }

  .rn__body {
    display: grid;
    grid-template-columns: 19rem minmax(0, 1fr);
    height: 40rem;
  }

  .rn__side {
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
    padding: var(--space-md);
    border-right: 1px solid var(--line);
    overflow-y: auto;
    min-height: 0;
  }

  .rn__side section {
    display: grid;
    gap: 0.45rem;
  }

  h4 {
    margin: 0;
    font-family: var(--font-mono);
    font-size: var(--fs-meta);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--muted);
    font-weight: 500;
  }

  .rn__filters {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;
  }

  label {
    display: grid;
    gap: 0.25rem;
  }

  label > span {
    font-family: var(--font-mono);
    font-size: var(--fs-meta);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--muted);
  }

  select,
  input[type='search'] {
    font: inherit;
    font-size: var(--fs-caption);
    padding: 0.4rem 0.55rem;
    border: 1px solid var(--line-strong);
    border-radius: var(--r-control);
    background: var(--surface);
    color: var(--ink);
    min-width: 0;
  }

  .rn__groups {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }

  .grp {
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    border: 2px solid transparent;
    background: hsl(var(--h) 55% var(--l));
    color: #fff;
    font: 600 0.75rem/1 var(--font-mono);
    cursor: pointer;
  }

  .grp--all {
    width: 2.4rem;
    background: var(--surface);
    color: var(--ink);
    border-color: var(--line-strong);
  }

  .grp[aria-pressed='true'] {
    outline: 2px solid var(--ink);
    outline-offset: 2px;
  }

  .rn__summary {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.3rem;
    font-size: var(--fs-caption);
  }

  .rn__summary li {
    display: grid;
    grid-template-columns: 0.7rem 4.2rem 1fr 2rem;
    align-items: center;
    gap: 0.45rem;
  }

  .rn__summary i,
  .rn__legend .dot {
    width: 0.7rem;
    height: 0.7rem;
    border-radius: 50%;
  }

  .rn__summary b {
    text-align: right;
    font-family: var(--font-mono);
    font-weight: 500;
  }

  .bar {
    height: 0.45rem;
    border-radius: 99px;
    background: var(--surface-3);
    overflow: hidden;
  }

  .bar span {
    display: block;
    height: 100%;
    border-radius: 99px;
  }

  .rn__meta {
    margin: 0;
    font-size: var(--fs-meta);
    color: var(--muted);
  }

  .rn__roadno {
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: 0.5rem;
  }

  .rn__list {
    list-style: none;
    margin: 0;
    padding: 0;
    border-top: 1px solid var(--line);
  }

  .rn__list li {
    padding: 0.5rem 0.25rem;
    border-bottom: 1px solid var(--line);
    font-size: var(--fs-caption);
  }

  .rn__list li.on {
    background: var(--accent-soft);
  }

  .rn__list p {
    margin: 0.15rem 0 0;
    color: var(--ink-2);
  }

  .rn__row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .rn__rt {
    font-weight: 600;
    color: var(--danger);
  }

  .rn__row button {
    margin-left: auto;
    font: inherit;
    font-size: 0.7rem;
    padding: 0.1rem 0.5rem;
    border-radius: 99px;
    border: 1px solid var(--line-strong);
    background: var(--surface);
    color: var(--ink);
    cursor: pointer;
  }

  .rn__km {
    color: var(--muted) !important;
  }

  .mono {
    font-family: var(--font-mono);
    font-size: 0.72rem;
  }

  .rn__map {
    position: relative;
    z-index: 0;
    background: var(--surface-2);
  }

  .rn__msg {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    margin: 0;
    color: var(--muted);
    font-size: var(--fs-sm);
  }

  .rn__legend {
    position: absolute;
    right: 0.75rem;
    bottom: 1.75rem;
    z-index: 500;
    display: grid;
    gap: 0.35rem;
    padding: 0.65rem 0.8rem;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--r-control);
    box-shadow: var(--shadow-1);
    font-size: var(--fs-caption);
  }

  .rn__legend:empty {
    display: none;
  }

  .rn__legend ul {
    list-style: none;
    margin: 0 0 0.2rem;
    padding: 0;
    display: grid;
    gap: 0.2rem;
  }

  .rn__legend li {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    color: var(--ink-2);
  }

  .rn__legend .ln {
    width: 1.2rem;
    height: 3px;
    border-radius: 2px;
  }

  .rn__legend .ln--thick {
    height: 5px;
  }

  /*
   * Leaflet's attribution links (#0078a8) sit on a box of 80% white over the tiles,
   * which gives about 3.3:1 over the dark map. This is the nearest shade that keeps
   * 4.5:1 there and over light tiles. Leaflet takes the underline off these links,
   * so it goes back on: colour alone would not mark them as links.
   */
  .rn__map :global(.leaflet-control-attribution a) {
    color: #005f88;
    text-decoration: underline;
  }

  @media (max-width: 900px) {
    .rn__body {
      grid-template-columns: 1fr;
      grid-template-rows: 26rem auto;
      height: auto;
    }

    .rn__map {
      order: -1;
    }

    .rn__side {
      border-right: 0;
      border-top: 1px solid var(--line);
      max-height: 32rem;
    }

    .rn__counts {
      margin-left: 0;
    }

    /* Too big for a phone-width map; the side panel's summary carries the station colours. */
    .rn__legend {
      display: none;
    }
  }
</style>
