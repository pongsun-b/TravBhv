<script>
  /**
   * Traffic dashboard for the study highways around Bangkok. Pick a model,
   * station, direction and festival, then show the published forecast for it:
   * the map marks the reference stations, and the panels below give volume,
   * accuracy (MAE, MAPE, RMSE) and the daily pattern. The site is static, so
   * "Show prediction" looks up the project's published results rather than
   * running a model in the browser.
   */
  import { onMount } from 'svelte';
  import { asset } from '$app/paths';
  import { loadLeaflet, addBasemap } from '#lib/leaflet.js';
  import ForecastChart from '#lib/components/ForecastChart.svelte';
  import {
    stations,
    routes,
    forecasts,
    modelNames,
    festivalNames,
    songkranRoute1,
    routeColors
  } from '#lib/data/holiday-traffic.js';

  /** @typedef {import('#lib/data/holiday-traffic.js').Forecast} Forecast */
  /** @typedef {import('#lib/data/holiday-traffic.js').Station} Station */
  /** @typedef {import('leaflet').Map} LeafletMap */
  /** @typedef {{ route: string }} RoadProps  the one property this page reads from road-sections.geojson */
  /** @typedef {import('geojson').Feature<import('geojson').Geometry, RoadProps>} RoadFeature */
  /** @typedef {import('geojson').FeatureCollection<import('geojson').Geometry, RoadProps>} RoadSections */

  let model = $state('transformer');
  let stationId = $state('all');
  let direction = $state('inbound');
  let festival = $state('none');
  let year = $state(2023);
  let showRoutes = $state(false);

  /* What the panels show: set by "Show prediction", not by every control change. */
  let result = $state(/** @type {Forecast | null} */ (null));
  let notice = $state('');

  const years = $derived(
    [...new Set(forecasts.filter((f) => festival === 'none' || f.festival === festival).map((f) => f.year))].sort()
  );
  $effect(() => {
    if (years.length && !years.includes(year)) year = years[years.length - 1];
  });

  const station = $derived(stations.find((s) => s.id === stationId));
  /** @param {string} no a route number */
  const routeName = (no) => routes.find((r) => r.no === no)?.name ?? '';

  function run() {
    notice = '';
    if (festival === 'none') {
      result = null;
      notice = 'Pick a festival: forecasts cover the seven high-risk days of Songkran and New Year.';
      return;
    }
    const route = station?.route;
    const hit = forecasts.find(
      (f) =>
        f.model === model &&
        f.festival === festival &&
        f.year === year &&
        f.direction === direction &&
        (!route || f.route === route)
    );
    if (!hit) {
      result = null;
      notice = `No published ${modelNames[model]} forecast for ${festivalNames[festival]} ${year}, ${direction}${route ? `, Route ${route}` : ''}. Published so far: ${forecasts
        .map((f) => `${modelNames[f.model]} ${festivalNames[f.festival]} ${f.year} Route ${f.route} ${f.direction}`)
        .join('; ')}.`;
      return;
    }
    result = hit;
    const s = stations.find((x) => x.route === hit.route);
    if (s) focusStation(s.id);
  }

  /* -------------------------------------------------------------- metrics */

  const metrics = $derived.by(() => {
    if (!result) return null;
    const { actual: a, predicted: p } = result;
    const n = a.length;
    const mae = a.reduce((s, v, i) => s + Math.abs(p[i] - v), 0) / n;
    const mape = (a.reduce((s, v, i) => s + Math.abs(p[i] - v) / v, 0) / n) * 100;
    const rmse = Math.sqrt(a.reduce((s, v, i) => s + (p[i] - v) ** 2, 0) / n);
    return { mae, mape, rmse };
  });

  /** @param {number} v */
  const fmtNum = (v) => (v >= 1000 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1));

  /* Daily pattern: the ten-year Route 1 Songkran series where it applies, else the forecast's actuals. */
  const pattern = $derived.by(() => {
    if (!result) return null;
    if (result.festival === 'songkran' && result.route === '1' && result.direction === 'inbound') {
      /* The callback loses the null check above; result is still the same Forecast here. */
      const s = songkranRoute1.series.find((x) => x.year === /** @type {Forecast} */ (result).year);
      if (s) return { labels: songkranRoute1.days, values: s.values, unit: songkranRoute1.unit };
    }
    return { labels: result.labels, values: result.actual, unit: result.unit };
  });
  const patternMax = $derived(pattern ? Math.max(...pattern.values) : 1);

  /* ------------------------------------------------------------------ map */

  let el = $state(/** @type {HTMLElement | null} */ (null));
  let status = $state('loading');
  /*
   * Set in onMount before status becomes 'ready'. Code that runs only after that
   * (the focus handler and the route layer effect) casts it to LeafletMap.
   */
  /** @type {LeafletMap | undefined} */
  let map;
  /** @type {typeof import('leaflet')} */
  let L;
  /** @type {import('leaflet').GeoJSON | null} */
  let routeLayer = null;
  const markers = /** @type {Map<string, import('leaflet').Marker>} */ (new Map());

  /**
   * @param {Station} s
   * @param {boolean} on whether the station is the selected one
   * @returns {import('leaflet').DivIcon}
   */
  function icon(s, on) {
    const size = on ? 34 : 26;
    return L.divIcon({
      className: 'td-pin',
      html: `<span style="--c:${routeColors[s.route]};width:${size}px;height:${size}px">${s.route}</span>`,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2]
    });
  }

  /** @param {string} id a station id */
  function focusStation(id) {
    stationId = id;
    const s = stations.find((x) => x.id === id);
    if (s && map) map.flyTo([s.lat, s.lon], 11, { duration: 0.6 });
  }

  onMount(() => {
    let cancelled = false;
    loadLeaflet()
      .then((lib) => {
        if (cancelled) return;
        L = lib;
        map = L.map(/** @type {HTMLElement} */ (el), { scrollWheelZoom: false }).setView([13.95, 100.55], 9);
        addBasemap(L, map);
        for (const s of stations) {
          const m = L.marker([s.lat, s.lon], { icon: icon(s, false), keyboard: true, title: s.id })
            .addTo(map)
            .bindTooltip(`${s.id} · Route ${s.route} ${routeName(s.route)}`);
          m.on('click', () => focusStation(s.id));
          markers.set(s.id, m);
        }
        map.fitBounds(L.latLngBounds(stations.map((s) => [s.lat, s.lon])).pad(0.3));
        map.once('focus', () => /** @type {LeafletMap} */ (map).scrollWheelZoom.enable());
        status = 'ready';
      })
      .catch(() => (status = 'error'));
    return () => {
      cancelled = true;
      map?.remove();
    };
  });

  $effect(() => {
    if (status !== 'ready') return;
    for (const s of stations) markers.get(s.id)?.setIcon(icon(s, s.id === stationId));
  });

  $effect(() => {
    if (status !== 'ready') return;
    if (!showRoutes) {
      routeLayer?.remove();
      return;
    }
    if (routeLayer) {
      routeLayer.addTo(/** @type {LeafletMap} */ (map));
      return;
    }
    const study = new Set(routes.map((r) => r.no));
    fetch(asset('geo/holiday/road-sections.geojson'))
      .then((r) => r.json())
      .then((/** @type {RoadSections} */ fc) => {
        if (!showRoutes) return;
        routeLayer = L.geoJSON(
          /** @type {RoadSections} */ ({ type: 'FeatureCollection', features: fc.features.filter((f) => study.has(f.properties.route)) }),
          {
            /* Leaflet's types make the feature optional, but it always passes the layer's feature. */
            style: (f) => ({ color: routeColors[/** @type {RoadFeature} */ (f).properties.route], weight: 3.5, opacity: 0.85 }),
            onEachFeature: (/** @type {RoadFeature} */ f, layer) => layer.bindTooltip(`Route ${f.properties.route} ${routeName(f.properties.route)}`)
          }
        ).addTo(/** @type {LeafletMap} */ (map));
        routeLayer.bringToBack();
      })
      .catch(() => (notice = 'The road layer could not be loaded.'));
  });
</script>

<div class="td">
  <aside class="td__side">
    <div class="td__brand">
      <strong>PER traffic dashboard</strong>
      <span>Holiday traffic prediction</span>
    </div>

    <fieldset>
      <legend><b>1</b> Prediction model</legend>
      <select bind:value={model} aria-label="Prediction model">
        <option value="transformer">Transformer time series</option>
        <option value="randomForest">Random Forest</option>
      </select>
    </fieldset>

    <fieldset>
      <legend><b>2</b> PER station</legend>
      <select bind:value={stationId} onchange={() => stationId !== 'all' && focusStation(stationId)} aria-label="PER station">
        <option value="all">All PERs</option>
        {#each stations as s (s.id)}
          <option value={s.id}>{s.id} · Route {s.route}</option>
        {/each}
      </select>
      <select bind:value={direction} aria-label="Direction">
        <option value="inbound">→ Inbound</option>
        <option value="outbound">← Outbound</option>
      </select>
    </fieldset>

    <fieldset>
      <legend><b>3</b> Event</legend>
      <select bind:value={festival} aria-label="Event">
        <option value="none">No event</option>
        <option value="songkran">Songkran</option>
        <option value="newYear">New Year</option>
      </select>
      <select bind:value={year} aria-label="Year" disabled={festival === 'none'}>
        {#each years as y (y)}
          <option value={y}>{y}</option>
        {/each}
      </select>
    </fieldset>

    <fieldset>
      <legend><b>4</b> Route display</legend>
      <label class="switch">
        <input type="checkbox" bind:checked={showRoutes} />
        <span>Show the study highways</span>
      </label>
    </fieldset>

    <button type="button" class="td__run" onclick={run}>▶ Show prediction</button>
    {#if notice}<p class="td__notice" role="status">{notice}</p>{/if}
  </aside>

  <div class="td__map basemap-muted" bind:this={el} role="region" aria-label="Map of the PER reference stations around Bangkok">
    {#if status === 'loading'}<p class="td__msg">Loading map…</p>{/if}
    {#if status === 'error'}<p class="td__msg">The map could not load. Check the connection and reload.</p>{/if}
    <div class="td__chip">Model: {modelNames[model]}</div>
    <div class="td__legend">
      <h4>PER stations</h4>
      <ul>
        {#each stations as s (s.id)}
          <li>
            <button type="button" class:on={s.id === stationId} onclick={() => focusStation(s.id)}>
              <i style:background={routeColors[s.route]}></i>{s.id} · Rt.{s.route}
            </button>
          </li>
        {/each}
      </ul>
    </div>
  </div>

  <section class="td__panel td__panel--volume">
    <header><h4>Traffic volume</h4><span class="tag">{result ? `${festivalNames[result.festival]} ${result.year}` : 'No data'}</span></header>
    {#if result}
      <ForecastChart
        labels={result.labels}
        lines={[
          { name: 'Actual', values: result.actual, kind: 'actual', color: 'var(--ink)' },
          { name: `${modelNames[result.model]} forecast`, values: result.predicted, kind: 'pred', color: 'var(--accent)' },
          ...(result.baseline ? [{ name: 'Baseline', values: result.baseline, kind: 'baseline', color: 'var(--muted)' }] : [])
        ]}
        unit={result.unit}
        height={220}
        caption={`Route ${result.route} ${result.direction}, ${result.source}`}
      />
    {:else}
      <p class="empty">Pick an event and show a prediction.</p>
    {/if}
  </section>

  <section class="td__panel td__panel--acc">
    <header><h4>Model accuracy</h4><span class="tag">MAE · MAPE · RMSE</span></header>
    <div class="kpis">
      <div class="kpi" style:--c="var(--hue-2)"><span>MAE</span><strong>{metrics ? fmtNum(metrics.mae) : '—'}</strong><small>{result ? result.unit.replace(/^mean /, '') : 'vehicles'}</small></div>
      <div class="kpi" style:--c="var(--hue-1)"><span>MAPE</span><strong>{metrics ? metrics.mape.toFixed(1) : '—'}</strong><small>percent</small></div>
      <div class="kpi" style:--c="var(--hue-3)"><span>RMSE</span><strong>{metrics ? fmtNum(metrics.rmse) : '—'}</strong><small>{result ? result.unit.replace(/^mean /, '') : 'vehicles'}</small></div>
    </div>
    {#if !result}<p class="empty empty--small">Show a prediction to score it.</p>{/if}
  </section>

  <section class="td__panel td__panel--pat">
    <header><h4>Traffic pattern</h4><span class="tag">Daily volume</span></header>
    {#if pattern}
      <ol class="bars" aria-label="Daily volume, {pattern.unit}">
        {#each pattern.values as v, i (i)}
          <li>
            <span class="bars__bar" style:height="{(v / patternMax) * 100}%" title="{pattern.labels[i]}: {fmtNum(v)}"></span>
            <span class="bars__lab">{pattern.labels[i]}</span>
          </li>
        {/each}
      </ol>
      <p class="unit">{pattern.unit}</p>
    {:else}
      <p class="empty">Daily volume appears with a prediction.</p>
    {/if}
  </section>
</div>

<style>
  .td {
    display: grid;
    grid-template-columns: 16rem minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr);
    grid-template-rows: 34rem auto;
    grid-template-areas:
      'side map map map'
      'side vol acc pat';
    border: 1px solid var(--line);
    border-radius: var(--r-surface);
    background: var(--surface);
    overflow: hidden;
  }

  .td__side {
    grid-area: side;
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
    padding: var(--space-md);
    background: var(--surface-2);
    border-right: 1px solid var(--line);
  }

  .td__brand {
    display: grid;
    gap: 0.15rem;
    padding: 0.75rem;
    border-radius: var(--r-control);
    background: var(--accent);
    color: var(--paper);
    text-align: center;
  }

  /* The global strong rule sets ink, which fails on the accent fill; match the box text. */
  .td__brand strong {
    color: var(--paper);
  }

  .td__brand span {
    font-size: var(--fs-caption);
    opacity: 0.85;
  }

  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.4rem;
  }

  legend {
    font-family: var(--font-mono);
    font-size: var(--fs-meta);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--muted);
    margin-bottom: 0.4rem;
  }

  legend b {
    color: var(--accent-ink);
    margin-right: 0.35rem;
  }

  select {
    font: inherit;
    font-size: var(--fs-sm);
    padding: 0.45rem 0.6rem;
    border: 1px solid var(--line-strong);
    border-radius: var(--r-control);
    background: var(--surface);
    color: var(--ink);
  }

  .switch {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: var(--fs-sm);
    color: var(--ink-2);
    cursor: pointer;
  }

  .switch input {
    accent-color: var(--accent);
    width: 16px;
    height: 16px;
  }

  .td__run {
    font: inherit;
    font-weight: 600;
    padding: 0.7rem;
    border: 0;
    border-radius: var(--r-control);
    background: var(--ink);
    color: var(--paper);
    cursor: pointer;
  }

  .td__run:hover {
    background: var(--accent);
  }

  .td__notice {
    margin: 0;
    font-size: var(--fs-caption);
    color: var(--ink-2);
  }

  .td__map {
    grid-area: map;
    position: relative;
    z-index: 0;
    background: var(--surface-2);
  }

  .td__msg {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    margin: 0;
    color: var(--muted);
    font-size: var(--fs-sm);
  }

  .td__chip,
  .td__legend {
    position: absolute;
    z-index: 500;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: var(--r-control);
    box-shadow: var(--shadow-1);
  }

  .td__chip {
    top: 0.75rem;
    left: 3.5rem;
    padding: 0.3rem 0.6rem;
    font-family: var(--font-mono);
    font-size: var(--fs-meta);
    color: var(--ink-2);
  }

  .td__legend {
    top: 0.75rem;
    right: 0.75rem;
    padding: 0.6rem 0.7rem;
    max-height: calc(100% - 1.5rem);
    overflow-y: auto;
  }

  .td__legend h4 {
    margin: 0 0 0.35rem;
    font-family: var(--font-mono);
    font-size: var(--fs-meta);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--muted);
  }

  .td__legend ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .td__legend button {
    display: flex;
    align-items: center;
    gap: 0.45rem;
    width: 100%;
    padding: 0.15rem 0.3rem;
    border: 0;
    border-radius: 4px;
    background: transparent;
    font-family: var(--font-mono);
    font-size: 0.72rem;
    color: var(--ink-2);
    cursor: pointer;
    text-align: left;
  }

  .td__legend button.on {
    background: var(--accent-soft);
    color: var(--ink);
  }

  .td__legend i {
    width: 0.6rem;
    height: 0.6rem;
    border-radius: 50%;
    flex: none;
  }

  /*
   * Leaflet's attribution links (#0078a8) sit on a box of 80% white over the tiles,
   * which gives about 3.3:1 over the dark map. This is the nearest shade that keeps
   * 4.5:1 there and over light tiles. Leaflet takes the underline off these links,
   * so it goes back on: colour alone would not mark them as links.
   */
  .td__map :global(.leaflet-control-attribution a) {
    color: #005f88;
    text-decoration: underline;
  }

  :global(.td-pin span) {
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: var(--c);
    color: #fff;
    border: 2px solid #fff;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.35);
    font: 600 0.68rem/1 var(--font-mono);
  }

  .td__panel {
    border-top: 1px solid var(--line);
    padding: var(--space-md);
    min-height: 15rem;
    display: flex;
    flex-direction: column;
    gap: var(--space-sm);
  }

  .td__panel + .td__panel {
    border-left: 1px solid var(--line);
  }

  .td__panel--volume {
    grid-area: vol;
  }

  .td__panel--acc {
    grid-area: acc;
  }

  .td__panel--pat {
    grid-area: pat;
  }

  .td__panel header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }

  .td__panel h4 {
    margin: 0;
    font-size: var(--fs-sm);
  }

  .tag {
    font-family: var(--font-mono);
    font-size: 0.68rem;
    padding: 0.15rem 0.45rem;
    border-radius: 999px;
    border: 1px solid var(--line-strong);
    color: var(--muted);
    white-space: nowrap;
  }

  .empty {
    margin: auto;
    text-align: center;
    font-size: var(--fs-caption);
    color: var(--muted);
  }

  .empty--small {
    margin: 0;
  }

  .kpis {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 0.5rem;
    margin-block: auto;
  }

  .kpi {
    display: grid;
    justify-items: center;
    gap: 0.2rem;
    padding: 0.7rem 0.3rem;
    border: 1px solid var(--line);
    border-top: 3px solid var(--c);
    border-radius: var(--r-control);
    text-align: center;
  }

  .kpi span {
    font-family: var(--font-mono);
    font-size: var(--fs-meta);
    font-weight: 600;
    color: var(--c);
  }

  .kpi strong {
    font-size: 1.15rem;
    font-variant-numeric: tabular-nums;
  }

  .kpi small {
    font-size: 0.68rem;
    color: var(--muted);
  }

  .bars {
    list-style: none;
    margin: 0;
    padding: 0;
    flex: 1;
    min-height: 9rem;
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: 1fr;
    gap: 0.35rem;
    align-items: end;
  }

  .bars li {
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    align-items: center;
    gap: 0.3rem;
  }

  .bars__bar {
    width: 100%;
    max-width: 2rem;
    background: var(--accent);
    border-radius: 3px 3px 0 0;
  }

  .bars__lab {
    font-family: var(--font-mono);
    font-size: 0.62rem;
    color: var(--muted);
    white-space: nowrap;
  }

  .unit {
    margin: 0;
    font-size: var(--fs-caption);
    color: var(--muted);
  }

  @media (max-width: 1000px) {
    .td {
      grid-template-columns: 1fr;
      grid-template-rows: auto 26rem auto auto auto;
      grid-template-areas: 'side' 'map' 'vol' 'acc' 'pat';
    }

    .td__side {
      border-right: 0;
      border-bottom: 1px solid var(--line);
    }

    .td__panel + .td__panel {
      border-left: 0;
    }

    .td__legend {
      display: none;
    }
  }
</style>
