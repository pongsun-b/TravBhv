<script>
  /**
   * One map, three functions: PER stations by online rate, road sections by
   * class or volume, and a traffic dashboard for the station you pick.
   * Leaflet on OpenStreetMap data with CARTO basemap tiles; Leaflet is loaded
   * in the browser only, because the page itself is prerendered.
   */
  import 'leaflet/dist/leaflet.css';
  import { onMount } from 'svelte';
  import TimeSeriesChart from '$lib/components/TimeSeriesChart.svelte';
  import {
    stations,
    routes,
    onlineBands,
    volumeBands,
    songkranRoute1
  } from '$lib/data/holiday-traffic.js';

  const modes = [
    { id: 'stations', label: 'PER stations' },
    { id: 'roads', label: 'Road sections' },
    { id: 'dashboard', label: 'Traffic dashboard' }
  ];

  const roadClasses = [
    { label: 'National (1–99)', color: '#e0443e' },
    { label: 'Primary (100–999)', color: '#ee7d2b' },
    { label: 'Secondary (1000–3999)', color: '#e6b422' },
    { label: 'Local (4000+)', color: '#5a9a3c' }
  ];

  /* Only Route 1 has published counts so far; the rest arrive with project access. */
  const seriesByRoute = { '1': songkranRoute1 };

  let mode = $state('stations');
  let roadColour = $state('class'); // class | volume
  let selectedId = $state(stations[0].id);
  const selected = $derived(stations.find((s) => s.id === selectedId));
  const routeName = (no) => routes.find((r) => r.no === no)?.name ?? '';
  const bandFor = (pct) => onlineBands.find((b) => pct >= b.min);

  let el = $state(null);
  let status = $state('loading');
  let map;
  let markers = new Map();

  onMount(() => {
    let cancelled = false;
    import('leaflet')
      .then(({ default: L }) => {
        if (cancelled) return;
        const dark = document.documentElement.dataset.theme === 'dark';
        map = L.map(el, { scrollWheelZoom: false, zoomControl: true }).setView([13.95, 100.55], 9);
        L.tileLayer(
          `https://{s}.basemaps.cartocdn.com/${dark ? 'dark_all' : 'light_all'}/{z}/{x}/{y}{r}.png`,
          {
            maxZoom: 18,
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          }
        ).addTo(map);

        for (const s of stations) {
          const m = L.circleMarker([s.lat, s.lon], {
            radius: 8,
            weight: 2,
            color: '#fff',
            fillColor: bandFor(s.online).color,
            fillOpacity: 0.95
          })
            .addTo(map)
            .bindTooltip(`${s.id} · Route ${s.route} · ${s.online}% online`);
          m.on('click', () => {
            selectedId = s.id;
            mode = 'dashboard';
          });
          markers.set(s.id, m);
        }
        map.fitBounds(L.latLngBounds(stations.map((s) => [s.lat, s.lon])).pad(0.25));
        // Scroll zoom only once the reader has clicked into the map, so the page still scrolls.
        map.once('focus', () => map.scrollWheelZoom.enable());
        status = 'ready';
      })
      .catch(() => (status = 'error'));
    return () => {
      cancelled = true;
      map?.remove();
    };
  });

  $effect(() => {
    for (const [id, m] of markers) m.setStyle({ radius: id === selectedId ? 11 : 8 });
  });

  function pick(id) {
    selectedId = id;
    const s = stations.find((x) => x.id === id);
    map?.flyTo([s.lat, s.lon], 11, { duration: 0.6 });
  }
</script>

<div class="hm">
  <div class="hm__tabs" role="tablist" aria-label="Map function">
    {#each modes as m (m.id)}
      <button
        type="button"
        role="tab"
        aria-selected={mode === m.id}
        class="hm__tab"
        onclick={() => (mode = m.id)}>{m.label}</button
      >
    {/each}
  </div>

  <div class="hm__stage">
    <div class="hm__map" bind:this={el} role="region" aria-label="Map of PER stations on the study highways">
      {#if status === 'loading'}<p class="hm__msg">Loading map…</p>{/if}
      {#if status === 'error'}<p class="hm__msg">The map could not load. Check the connection and reload.</p>{/if}
    </div>

    <aside class="hm__panel">
      {#if mode === 'stations'}
        <h3>PER stations</h3>
        <p class="hm__note">
          One reference station per route, coloured by the share of hours it reported data. Click a
          station to open its dashboard.
        </p>
        <ul class="legend">
          {#each onlineBands as b (b.label)}
            <li><i style="background:{b.color}"></i>{b.label}</li>
          {/each}
        </ul>
        <ul class="list">
          {#each stations as s (s.id)}
            <li>
              <button type="button" class:on={s.id === selectedId} onclick={() => pick(s.id)}>
                <span class="mono">{s.id}</span>
                <span>Route {s.route}</span>
                <span class="mono">{s.online}%</span>
              </button>
            </li>
          {/each}
        </ul>
      {:else if mode === 'roads'}
        <h3>Road sections</h3>
        <fieldset class="seg">
          <legend>Colour by</legend>
          <label><input type="radio" bind:group={roadColour} value="class" /> Road class</label>
          <label><input type="radio" bind:group={roadColour} value="volume" /> Volume</label>
        </fieldset>
        <ul class="legend legend--line">
          {#each roadColour === 'class' ? roadClasses : volumeBands as b (b.label)}
            <li><i style="background:{b.color}"></i>{b.label}{roadColour === 'volume' ? ' veh/day' : ''}</li>
          {/each}
        </ul>
        <p class="hm__note">
          3,044 DOH road sections. Road shapes are added to the map once the project data is shared
          to this page.
        </p>
      {:else}
        <h3>Traffic dashboard</h3>
        <label class="field">
          <span>Station</span>
          <select bind:value={selectedId} onchange={() => pick(selectedId)}>
            {#each stations as s (s.id)}
              <option value={s.id}>{s.id} · Route {s.route}</option>
            {/each}
          </select>
        </label>
        <dl class="facts">
          <div><dt>Route</dt><dd>{selected.route} {routeName(selected.route)}</dd></div>
          <div><dt>Online</dt><dd>{selected.online}% of hours</dd></div>
          <div><dt>Location</dt><dd class="mono">{selected.lat.toFixed(4)}, {selected.lon.toFixed(4)}</dd></div>
        </dl>
        {#if seriesByRoute[selected.route]}
          <TimeSeriesChart data={seriesByRoute[selected.route]} compact />
        {:else}
          <p class="hm__note">
            Daily counts for this station are shared with approved users. Route 1 is open as a sample.
          </p>
        {/if}
      {/if}
    </aside>
  </div>
</div>

<style>
  .hm {
    border: 1px solid var(--line);
    border-radius: var(--r-surface);
    background: var(--surface);
    overflow: hidden;
  }

  .hm__tabs {
    display: flex;
    gap: 0.25rem;
    padding: 0.5rem;
    border-bottom: 1px solid var(--line);
    overflow-x: auto;
  }

  .hm__tab {
    font: inherit;
    font-size: var(--fs-sm);
    padding: 0.45rem 0.9rem;
    border: 0;
    border-radius: var(--r-control);
    background: transparent;
    color: var(--ink-2);
    cursor: pointer;
    white-space: nowrap;
  }

  .hm__tab[aria-selected='true'] {
    background: var(--accent-soft);
    color: var(--accent-ink);
    font-weight: 500;
  }

  .hm__stage {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 22rem;
    min-height: 34rem;
  }

  .hm__map {
    position: relative;
    min-height: 34rem;
    background: var(--surface-2);
    z-index: 0;
  }

  .hm__msg {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    margin: 0;
    color: var(--muted);
    font-size: var(--fs-sm);
  }

  .hm__panel {
    border-left: 1px solid var(--line);
    padding: var(--space-lg);
    display: flex;
    flex-direction: column;
    gap: var(--space-md);
    overflow-y: auto;
    max-height: 34rem;
  }

  .hm__panel h3 {
    margin: 0;
  }

  .hm__note {
    margin: 0;
    font-size: var(--fs-sm);
    color: var(--ink-2);
  }

  .legend {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.35rem;
    font-size: var(--fs-sm);
  }

  .legend li {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .legend i {
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
    flex: none;
  }

  .legend--line i {
    width: 1.4rem;
    height: 0.25rem;
    border-radius: 2px;
  }

  .list {
    list-style: none;
    margin: 0;
    padding: 0;
    border-top: 1px solid var(--line);
  }

  .list button {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr auto auto;
    gap: 0.75rem;
    padding: 0.55rem 0.25rem;
    font: inherit;
    font-size: var(--fs-sm);
    text-align: left;
    border: 0;
    border-bottom: 1px solid var(--line);
    background: transparent;
    color: var(--ink);
    cursor: pointer;
  }

  .list button.on {
    background: var(--accent-soft);
  }

  .mono {
    font-family: var(--font-mono);
    font-size: 0.82rem;
  }

  .seg {
    border: 0;
    margin: 0;
    padding: 0;
    display: flex;
    gap: 1rem;
    font-size: var(--fs-sm);
  }

  .seg legend,
  .field span {
    font-family: var(--font-mono);
    font-size: var(--fs-meta);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--muted);
    margin-bottom: 0.4rem;
  }

  .field {
    display: grid;
    gap: 0.4rem;
  }

  .field select {
    font: inherit;
    font-size: var(--fs-sm);
    padding: 0.45rem 0.6rem;
    border: 1px solid var(--line-strong);
    border-radius: var(--r-control);
    background: var(--surface);
    color: var(--ink);
  }

  .facts {
    margin: 0;
    font-size: var(--fs-sm);
    border-top: 1px solid var(--line);
  }

  .facts div {
    display: grid;
    grid-template-columns: 5.5rem 1fr;
    padding-block: 0.45rem;
    border-bottom: 1px solid var(--line);
  }

  .facts dt {
    color: var(--muted);
  }

  .facts dd {
    margin: 0;
  }

  @media (max-width: 900px) {
    .hm__stage {
      grid-template-columns: 1fr;
    }

    .hm__map {
      min-height: 22rem;
    }

    .hm__panel {
      border-left: 0;
      border-top: 1px solid var(--line);
      max-height: none;
    }
  }
</style>
