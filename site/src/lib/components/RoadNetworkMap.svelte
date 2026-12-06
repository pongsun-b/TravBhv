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
  import { loadLeaflet, addBasemap, tooltipText, cssColor, onThemeChange, flight, THAILAND } from '#lib/leaflet.js';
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
  const uid = $props.id();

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

  /*
   * The canvas renderer cannot read CSS variables: the pick line and the station rings
   * take the resolved colours, and take them again when the theme changes.
   */
  const pickStyle = () => ({ color: cssColor('--text'), weight: 7 });
  const ringColor = () => cssColor('--map-point-ring');
  function recolor() {
    pickLayer?.setStyle(pickStyle());
    const color = ringColor();
    stationLayer?.eachLayer((m) => /** @type {import('leaflet').CircleMarker} */ (m).setStyle({ color }));
  }

  onMount(() => {
    let cancelled = false;
    const stopWatching = onThemeChange(recolor);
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
      stopWatching();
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
        style: (/** @type {SectionFeature} */ f) => ({ color: classOf(f.properties).color, weight: f.properties.cls === 1 ? 2.6 : 1.6 }),
        onEachFeature: (f, layer) =>
          layer.bindTooltip(tooltipText(`Route ${f.properties.route} · ${f.properties.name}`), { sticky: true })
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
          return { color: volumeColor(v), weight: 2 + Math.min(6, v / 20000) };
        },
        onEachFeature: (f, layer) =>
          layer.bindTooltip(
            tooltipText(`Route ${f.properties.route} · ${f.properties.volume.toLocaleString('en-US')} veh/day`),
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
    const ring = ringColor();
    stationLayer = L.layerGroup(
      rows.map(({ f, pct }) => {
        const [lon, lat] = f.geometry.coordinates;
        return L.circleMarker([lat, lon], {
          renderer,
          radius: 5,
          weight: 1.2,
          color: ring,
          fillColor: bandOf(pct).color,
          // Leaflet's default fill is see-through; the stations are solid.
          fillOpacity: 1
        }).bindTooltip(
          tooltipText(`${f.properties.id} · Route ${f.properties.route} · ${pct == null ? 'no data' : pct.toFixed(1) + '% online'}`)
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
      map.flyToBounds(THAILAND, flight());
      return;
    }
    // status is 'ready' only after stationFc is set.
    /** @type {import('leaflet').LatLngTuple[]} */
    const pts = /** @type {StationCollection} */ (stationFc).features.filter((f) => f.properties.group === g).map((f) => [f.geometry.coordinates[1], f.geometry.coordinates[0]]);
    if (pts.length) map.flyToBounds(L.latLngBounds(pts).pad(0.25), { ...flight(), maxZoom: 11 });
  });

  /* Highlight one road section from the list: a solid line under the stations. */
  $effect(() => {
    if (status !== 'ready') return;
    pickLayer?.remove();
    pickLayer = null;
    if (!picked) return;
    pickLayer = L.geoJSON(picked, /** @type {SectionLayerOptions} */ ({ renderer, style: pickStyle() })).addTo(map);
    pickLayer.bringToFront();
    stationLayer?.eachLayer((m) => /** @type {import('leaflet').CircleMarker} */ (m).bringToFront());
    map.flyToBounds(pickLayer.getBounds().pad(0.4), { ...flight(), maxZoom: 12 });
  });

  const counts = $derived({
    per: stationFc?.features.length ?? 0,
    routes: sectionFc ? new Set(sectionFc.features.map((f) => f.properties.route)).size : 0,
    sections: sectionFc?.features.length ?? 0
  });
</script>

<div class="rn">
  <div class="rn__bar">
    <div class="seg" role="group" aria-label="Map layers">
      <button type="button" aria-pressed={showStations} onclick={() => (showStations = !showStations)}>PER stations</button>
      <button type="button" aria-pressed={showRoads} onclick={() => (showRoads = !showRoads)}>Road shapes</button>
      <button type="button" aria-pressed={showHeat} onclick={() => (showHeat = !showHeat)}>Traffic heatmap</button>
    </div>
    <p class="meta tabular">
      PER <b>{counts.per}</b> · Routes <b>{counts.routes}</b> · Sections <b>{counts.sections.toLocaleString('en-US')}</b>
    </p>
  </div>

  <div class="rn__body">
    <aside class="rn__side">
      <div class="rn__filters">
        <div class="field">
          <label for="{uid}-year">Year</label>
          <select id="{uid}-year" bind:value={year}>
            <option value="all">All years</option>
            {#each sectionYears as y (y)}<option value={String(y)}>{y}</option>{/each}
          </select>
        </div>
        <div class="field">
          <label for="{uid}-direction">Direction</label>
          <select id="{uid}-direction" bind:value={direction}>
            <option value="both">Both</option>
            <option value="in">Inbound</option>
            <option value="out">Outbound</option>
          </select>
        </div>
      </div>

      <section>
        <h4>Sections</h4>
        <div class="seg" role="group" aria-label="Station group">
          <button type="button" aria-pressed={group === 'all'} onclick={() => (group = 'all')}>All</button>
          {#each groups as g (g)}
            <button type="button" class="tabular" aria-pressed={group === g} onclick={() => (group = g)}>{g}</button>
          {/each}
        </div>
      </section>

      <section>
        <h4>Online % station summary</h4>
        <ul class="rn__summary">
          {#each summary as r (r.label)}
            <li>
              <span class="dot" style:background={r.color}></span>
              <span>{r.label}</span>
              <span class="bar"><span style:width="{r.w}%" style:background={r.color}></span></span>
              <b>{r.n}</b>
            </li>
          {/each}
        </ul>
        <p class="meta">{stationsShown.length} stations · {year === 'all' ? 'all years' : year} · {direction === 'both' ? 'both directions' : direction === 'in' ? 'inbound' : 'outbound'}</p>
      </section>

      <section>
        <h4 id="{uid}-sections">Road sections reference</h4>
        <div class="field">
          <label for="{uid}-search">Search road sections</label>
          <input id="{uid}-search" type="search" bind:value={query} placeholder="Search route, section or name" />
        </div>
        <div class="field">
          <label for="{uid}-road">Road number</label>
          <select id="{uid}-road" bind:value={roadNo}>
            <option value="all">All roads</option>
            {#each roadNos as r (r)}<option value={r}>Route {r}</option>{/each}
          </select>
        </div>
        <p class="meta tabular">{sectionList.length.toLocaleString('en-US')} of {sectionsInGroup.length.toLocaleString('en-US')} sections</p>
        <!-- The list scrolls in its own box, so it takes keyboard focus to scroll without a mouse. -->
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="rn__list" role="region" aria-labelledby="{uid}-sections" tabindex="0">
          <ul>
            {#each sectionList.slice(0, LIST_MAX) as f (f.properties.id)}
              <li>
                <div class="rn__row">
                  <span class="rn__rt">Route {f.properties.route}</span>
                  <span class="tabular">{f.properties.id}</span>
                  <button type="button" class="btn rn__pick" aria-pressed={picked === f} onclick={() => (picked = f)}>Map</button>
                </div>
                <p>{f.properties.name}</p>
                <p class="meta tabular">{km(f.properties.km_from)} to {km(f.properties.km_to)} · {f.properties.length_km.toFixed(2)} km</p>
              </li>
            {/each}
          </ul>
        </div>
        {#if sectionList.length > LIST_MAX}
          <p class="meta">Showing the first {LIST_MAX}. Search or pick a road to narrow the list.</p>
        {/if}
      </section>
    </aside>

    <div class="rn__view">
      <div class="rn__map basemap-muted" bind:this={el} role="region" aria-label="Map of PER stations and road sections in Thailand">
        {#if status === 'loading'}<p class="rn__msg">Loading map…</p>{/if}
        {#if status === 'error'}<p class="rn__msg">The map could not load. Check the connection and reload.</p>{/if}
      </div>
      {#if showStations || showRoads || showHeat}
        <div class="legends">
          {#if showStations}
            <div class="legend">
              <p class="legend__title">PER online %</p>
              <ul class="keys">
                {#each [...onlineBands, NO_DATA] as b (b.label)}<li><span class="dot" style:background={b.color}></span>{b.label}</li>{/each}
              </ul>
            </div>
          {/if}
          {#if showRoads}
            <div class="legend">
              <p class="legend__title">Road class</p>
              <ul class="keys">
                {#each roadClasses as c (c.label)}<li><span class="ln" style:background={c.color}></span>{c.label}</li>{/each}
              </ul>
            </div>
          {/if}
          {#if showHeat}
            <div class="legend">
              <p class="legend__title">Volume, veh/day</p>
              <ul class="keys">
                {#each volumeBands as b (b.label)}<li><span class="ln ln--thick" style:background={b.color}></span>{b.label}</li>{/each}
              </ul>
            </div>
          {/if}
        </div>
      {/if}
    </div>
  </div>
</div>

<style>
  .rn {
    display: grid;
    gap: 1.5rem;
  }

  .rn__bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 1rem 2rem;
  }

  /* Two layers can be on at once; a line in the ground colour keeps two filled buttons apart. */
  .rn__bar .seg > button[aria-pressed='true'] + button[aria-pressed='true'] {
    border-left-color: var(--bg);
  }

  .rn__body {
    display: grid;
    gap: 1.5rem 2rem;
  }

  /* Below 56rem the map comes first and the controls follow it. */
  .rn__view {
    order: -1;
    min-width: 0;
  }

  /*
   * The side panel scrolls in its own box. Its padding and negative margin leave room
   * for the focus outlines of the controls at its edges, which the scroll box would clip.
   */
  .rn__side {
    display: grid;
    align-content: start;
    gap: 2rem;
    max-height: 40rem;
    overflow-y: auto;
    margin: -0.4rem;
    padding: 0.4rem;
  }

  .rn__side section {
    display: grid;
    gap: 0.75rem;
  }

  .rn__filters {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
  }

  /* The label column takes the longest label, so "80% or more" stays on one line. */
  .rn__summary {
    display: grid;
    grid-template-columns: 0.875rem max-content minmax(0, 1fr) 2.5rem;
    gap: 0.4rem 0.6rem;
  }

  .rn__summary li {
    display: grid;
    grid-column: 1 / -1;
    grid-template-columns: subgrid;
    align-items: center;
    font-size: 1rem;
    line-height: 1.4;
  }

  .rn__summary b {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .dot {
    flex: none;
    width: 0.875rem;
    height: 0.875rem;
    border-radius: 50%;
  }

  .bar {
    height: 0.75rem;
  }

  .bar span {
    display: block;
    height: 100%;
  }

  .rn__list {
    max-height: 24rem;
    overflow-y: auto;
    margin-inline: -0.4rem;
    padding: 0.4rem;
  }

  .rn__list:focus-visible {
    outline-offset: -3px;
  }

  .rn__list ul {
    display: grid;
    gap: 0.75rem;
  }

  .rn__list li {
    font-size: 1rem;
    line-height: 1.5;
  }

  .rn__row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.25rem 0.75rem;
  }

  .rn__rt {
    font-weight: 600;
  }

  /* A compact button; pressed, it takes the text colour, as a .seg choice does. */
  .rn__pick {
    min-height: 2.75rem;
    margin-left: auto;
    padding: 0.25rem 0.75rem;
    font-size: 1rem;
  }

  .rn__pick[aria-pressed='true'] {
    background: var(--text);
    border-color: var(--text);
    color: var(--bg);
  }

  .rn__map {
    position: relative;
    z-index: 0;
    height: 26rem;
    background: var(--bg);
  }

  .rn__msg {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    max-width: none;
    color: var(--text-2);
  }

  .legends {
    display: grid;
    gap: 1.25rem;
    margin-top: 1.25rem;
  }

  .legend__title {
    font-weight: 600;
  }

  .keys {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1.5rem;
    margin-top: 0.5rem;
    font-size: 1rem;
    line-height: 1.5;
  }

  .keys li {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
  }

  .ln {
    flex: none;
    width: 1.25rem;
    height: 3px;
  }

  .ln--thick {
    height: 5px;
  }

  @container (min-width: 56rem) {
    .rn__body {
      grid-template-columns: 19rem minmax(0, 1fr);
      align-items: start;
    }

    .rn__view {
      order: 0;
    }

    .rn__map {
      height: 34rem;
    }
  }
</style>
