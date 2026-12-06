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
  import { loadLeaflet, addBasemap, tooltipText, flight } from '#lib/leaflet.js';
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

  const uid = $props.id();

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

  /* MAE and RMSE share the forecast's unit, without "mean". */
  const kpiUnit = $derived(result ? result.unit.replace(/^mean /, '') : '');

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

  /*
   * A pin is a disc in the route colour with no text: white or charcoal text at 16 px
   * falls short of 4.5:1 on some route colours, so the route number stays in the
   * tooltip and the station list. The icon box fits the selected size, and the
   * selected pin grows through a class, so a pin keeps keyboard focus when it is picked.
   */
  /**
   * @param {Station} s
   * @returns {import('leaflet').DivIcon}
   */
  function icon(s) {
    return L.divIcon({
      className: 'td-pin',
      html: `<span style="--c:${routeColors[s.route]}"></span>`,
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });
  }

  /** @param {string} id a station id */
  function focusStation(id) {
    stationId = id;
    const s = stations.find((x) => x.id === id);
    if (s && map) map.flyTo([s.lat, s.lon], 11, flight());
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
          const m = L.marker([s.lat, s.lon], { icon: icon(s), keyboard: true, title: s.id })
            .addTo(map)
            .bindTooltip(tooltipText(`${s.id} · Route ${s.route} ${routeName(s.route)}`));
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
    for (const s of stations) {
      const m = markers.get(s.id);
      const on = s.id === stationId;
      m?.getElement()?.classList.toggle('td-pin--on', on);
      m?.setZIndexOffset(on ? 1000 : 0);
    }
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
            style: (f) => ({ color: routeColors[/** @type {RoadFeature} */ (f).properties.route], weight: 3.5 }),
            onEachFeature: (/** @type {RoadFeature} */ f, layer) =>
              layer.bindTooltip(tooltipText(`Route ${f.properties.route} ${routeName(f.properties.route)}`))
          }
        ).addTo(/** @type {LeafletMap} */ (map));
        routeLayer.bringToBack();
      })
      .catch(() => (notice = 'The road layer could not be loaded.'));
  });
</script>

<div class="td">
  <div class="td__top">
    <div class="td__side">
      <div class="td__fields">
        <div class="field">
          <label for="{uid}-model">Prediction model</label>
          <select id="{uid}-model" bind:value={model}>
            <option value="transformer">Transformer time series</option>
            <option value="randomForest">Random Forest</option>
          </select>
        </div>
        <div class="field">
          <label for="{uid}-station">PER station</label>
          <select id="{uid}-station" bind:value={stationId} onchange={() => stationId !== 'all' && focusStation(stationId)}>
            <option value="all">All PERs</option>
            {#each stations as s (s.id)}
              <option value={s.id}>{s.id} · Route {s.route}</option>
            {/each}
          </select>
        </div>
        <div class="field">
          <label for="{uid}-direction">Direction</label>
          <select id="{uid}-direction" bind:value={direction}>
            <option value="inbound">Inbound</option>
            <option value="outbound">Outbound</option>
          </select>
        </div>
        <div class="field">
          <label for="{uid}-event">Event</label>
          <select id="{uid}-event" bind:value={festival}>
            <option value="none">No event</option>
            <option value="songkran">Songkran</option>
            <option value="newYear">New Year</option>
          </select>
        </div>
        <div class="field">
          <label for="{uid}-year">Year</label>
          <select id="{uid}-year" bind:value={year} disabled={festival === 'none'}>
            {#each years as y (y)}
              <option value={y}>{y}</option>
            {/each}
          </select>
        </div>
      </div>

      <label class="td__check">
        <input type="checkbox" bind:checked={showRoutes} />
        Show the study highways
      </label>

      <div>
        <button type="button" class="btn btn--primary" onclick={run}>Show prediction</button>
        <p class="hint td__notice" role="status">{notice}</p>
      </div>
    </div>

    <div class="td__view">
      <div class="td__map basemap-muted" bind:this={el} role="region" aria-label="Map of the PER reference stations around Bangkok">
        {#if status === 'loading'}<p class="td__msg">Loading map…</p>{/if}
        {#if status === 'error'}<p class="td__msg">The map could not load. Check the connection and reload.</p>{/if}
      </div>
      <p class="td__label" id="{uid}-stations">PER stations</p>
      <div class="seg td__stations" role="group" aria-labelledby="{uid}-stations">
        {#each stations as s (s.id)}
          <button type="button" aria-pressed={s.id === stationId} onclick={() => focusStation(s.id)}>
            <span class="dot" style:background={routeColors[s.route]}></span>{s.id}, Route {s.route}
          </button>
        {/each}
      </div>
    </div>
  </div>

  <div class="td__results">
    <section class="td__panel td__panel--volume">
      <h3>Traffic volume</h3>
      {#if result}
        <p class="meta">{festivalNames[result.festival]} {result.year}</p>
        <ForecastChart
          labels={result.labels}
          lines={[
            { name: 'Actual', values: result.actual, kind: 'actual', color: 'var(--text)' },
            { name: `${modelNames[result.model]} forecast`, values: result.predicted, kind: 'pred', color: 'var(--accent)' },
            ...(result.baseline ? [{ name: 'Baseline', values: result.baseline, kind: 'baseline', color: 'var(--text-2)' }] : [])
          ]}
          unit={result.unit}
          height={220}
          caption={`Route ${result.route} ${result.direction}, ${result.source}`}
        />
      {:else}
        <p class="hint">Pick an event and show a prediction.</p>
      {/if}
    </section>

    <section class="td__panel td__panel--acc">
      <h3>Model accuracy</h3>
      {#if metrics}
        <dl class="stats stats--compact">
          <div><dt>{fmtNum(metrics.mae)}</dt><dd>MAE, {kpiUnit}</dd></div>
          <div><dt>{metrics.mape.toFixed(1)}</dt><dd>MAPE, percent</dd></div>
          <div><dt>{fmtNum(metrics.rmse)}</dt><dd>RMSE, {kpiUnit}</dd></div>
        </dl>
      {:else}
        <p class="hint">Show a prediction to score it.</p>
      {/if}
    </section>

    <section class="td__panel td__panel--pat">
      <h3>Traffic pattern</h3>
      {#if pattern}
        <ol class="bars" aria-label="Daily volume, {pattern.unit}">
          {#each pattern.values as v, i (i)}
            <li>
              <span class="bars__bar" style:height="{(v / patternMax) * 100}%"></span>
              <span class="bars__lab" aria-hidden="true">{pattern.labels[i]}</span>
              <span class="visually-hidden">{pattern.labels[i]}: {fmtNum(v)}</span>
            </li>
          {/each}
        </ol>
        <p class="meta">{pattern.unit}</p>
      {:else}
        <p class="hint">Daily volume appears with a prediction.</p>
      {/if}
    </section>
  </div>
</div>

<style>
  .td {
    display: grid;
    gap: 3rem;
  }

  .td__top {
    display: grid;
    gap: 1.5rem;
  }

  .td__side {
    display: grid;
    align-content: start;
    gap: 1.25rem;
  }

  .td__fields {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(14rem, 100%), 1fr));
    gap: 1.25rem 1.5rem;
  }

  /* The browser fades a disabled select; it takes the secondary text colour instead. */
  select:disabled {
    border-color: var(--text-2);
    color: var(--text-2);
    opacity: 1;
  }

  .td__check {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 2.75rem;
    font-weight: 400;
    cursor: pointer;
  }

  .td__check input {
    flex: none;
    width: 1.25rem;
    height: 1.25rem;
    margin: 0;
  }

  .td__notice {
    margin-top: 0.75rem;
  }

  .td__view {
    min-width: 0;
  }

  .td__map {
    position: relative;
    z-index: 0;
    height: 26rem;
    background: var(--bg);
  }

  .td__msg {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    max-width: none;
    color: var(--text-2);
  }

  .td__label {
    margin-top: 1.25rem;
    font-weight: 600;
  }

  /* Equal columns, so the joined buttons form a tidy block at every width. */
  .td__stations {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(15rem, 100%), 1fr));
    margin-top: 0.75rem;
  }

  .td__stations button {
    gap: 0.5rem;
    font-variant-numeric: tabular-nums;
  }

  .dot {
    flex: none;
    width: 0.875rem;
    height: 0.875rem;
    border-radius: 50%;
  }

  /* Pins: a disc in the route colour with a white ring; the selected one is larger and outlined. */
  :global(.td-pin) {
    display: grid;
    place-items: center;
  }

  :global(.td-pin span) {
    width: 1.25rem;
    height: 1.25rem;
    border: 2px solid #ffffff;
    border-radius: 50%;
    background: var(--c);
  }

  :global(.td-pin--on span) {
    width: 1.75rem;
    height: 1.75rem;
    outline: 2px solid var(--map-point);
  }

  .td__results {
    display: grid;
    gap: 2rem 3.5rem;
  }

  .td__panel {
    min-width: 0;
  }

  .td__panel > * + * {
    margin-top: 1rem;
  }

  .td__panel > h3 + .meta {
    margin-top: 0.25rem;
  }

  .bars {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
    gap: 0.35rem;
    align-items: end;
    height: 12rem;
  }

  .bars li {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    align-items: center;
    gap: 0.3rem;
    height: 100%;
  }

  .bars__bar {
    width: 100%;
    max-width: 2.5rem;
    background: var(--accent);
  }

  .bars__lab {
    font-size: 1rem;
    line-height: 1.25;
    color: var(--text-2);
    font-variant-numeric: tabular-nums;
    text-align: center;
  }

  @container (min-width: 48rem) {
    .td__results {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .td__panel--volume {
      grid-column: 1 / -1;
    }
  }

  @container (min-width: 60rem) {
    .td__top {
      grid-template-columns: 17rem minmax(0, 1fr);
    }

    .td__map {
      height: 34rem;
    }
  }
</style>
