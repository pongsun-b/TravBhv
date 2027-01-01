<script>
  import { networkTotals, routeErrors, dailyErrors } from '#lib/data/holiday-traffic.js';

  const uid = $props.id();

  /* One level of detail at a time, and one day table at a time. */
  const views = [
    { key: 'network', label: 'Network total' },
    { key: 'route', label: 'By route' },
    { key: 'day', label: 'By day' }
  ];
  let view = $state('network');
  let shown = $state(0);
  const panel = $derived(dailyErrors[shown]);

  /** @param {number[]} a */
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  /** @param {string} no a route number */
  const routeLabel = (no) => (no === 'M7' ? 'Motorway 7' : `Route ${no}`);

  const headline = [
    { label: 'Network total', value: mean(networkTotals.map((t) => (Math.abs(t.predicted - t.actual) / t.actual) * 100)) },
    { label: 'By route', value: mean(Object.values(routeErrors)) },
    { label: 'By day', value: mean(dailyErrors.flatMap((p) => Object.values(p.routes).flat())) }
  ];

  /* Worst first, and the heat map keeps the same order. */
  const ranked = Object.entries(routeErrors).sort((a, b) => b[1] - a[1]);
  const worst = ranked[0][1];
  const top = Math.max(...networkTotals.flatMap((t) => [t.actual, t.predicted]));
  const peak = Math.max(...dailyErrors.flatMap((p) => Object.values(p.routes).flat()));

  /** @param {number} v vehicles */
  const millions = (v) => `${(v / 1e6).toFixed(2)} million`;

  /*
   * One hue from pale to dark, on one scale for all four panels. The ink is black or white,
   * whichever the cell allows: one of the two always reaches 4.5:1.
   */
  const PALE = [250, 240, 238];
  const DARK = [110, 16, 36];
  /** @param {number} v percent */
  function shade(v) {
    const rgb = PALE.map((c, i) => Math.round(c + (DARK[i] - c) * (v / peak)));
    const [r, g, b] = rgb.map((c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4));
    const ink = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff';
    return `background:rgb(${rgb.join(',')});color:${ink}`;
  }
</script>

<p>Random Forest error (MAPE) on the 2025 test year. The finer the detail, the larger the error.</p>
<dl class="stats stats--compact headline">
  {#each headline as h (h.label)}
    <div><dt>{h.value.toFixed(2)}%</dt><dd>{h.label}</dd></div>
  {/each}
</dl>

<div class="seg views" role="group" aria-label="Level of detail">
  {#each views as v (v.key)}
    <button type="button" aria-pressed={view === v.key} onclick={() => (view = v.key)}>{v.label}</button>
  {/each}
</div>

{#if view === 'network'}
  <h3>Network total over seven days</h3>
  <ul class="legend-row">
    <li><span class="swatch actual"></span>Actual</li>
    <li><span class="swatch predicted"></span>Forecast</li>
  </ul>
  <ul class="totals">
    {#each networkTotals as t (t.label)}
      <li>
        <p>{t.label}</p>
        <div class="row"><span class="track"><span class="bar actual" style:width="{(t.actual / top) * 100}%"></span></span><span><span class="visually-hidden">Actual </span>{millions(t.actual)}</span></div>
        <div class="row"><span class="track"><span class="bar predicted" style:width="{(t.predicted / top) * 100}%"></span></span><span><span class="visually-hidden">Forecast </span>{millions(t.predicted)}</span></div>
      </li>
    {/each}
  </ul>
{:else if view === 'route'}
  <h3>Error by route</h3>
  <p class="meta">MAPE of each route's seven-day total, largest first.</p>
  <ul class="routes">
    {#each ranked as [no, v] (no)}
      <li>
        <span>{routeLabel(no)}</span>
        <span class="track"><span class="bar predicted" style:width="{(v / worst) * 100}%"></span></span>
        <span class="num">{v.toFixed(2)}%</span>
      </li>
    {/each}
  </ul>
{:else}
  <h3>Error by day</h3>
  <p class="meta">Daily error in percent. Darker is worse, and every festival and direction shares one scale from 0 to {Math.round(peak)}.</p>
  <div class="field pick">
    <label for="{uid}-panel">Festival and direction</label>
    <select id="{uid}-panel" bind:value={shown}>
      {#each dailyErrors as p, i (p.label)}<option value={i}>{p.label}</option>{/each}
    </select>
  </div>
  <div class="table-scroll day">
        <table>
          <caption>{panel.label}</caption>
          <thead>
            <tr>
              <th scope="col">Route</th>
              {#each [1, 2, 3, 4, 5, 6, 7] as d (d)}<th scope="col"><abbr title="Day {d}">D{d}</abbr></th>{/each}
            </tr>
          </thead>
          <tbody>
            {#each ranked as [no] (no)}
              <tr>
                <th scope="row">{no}</th>
                {#each panel.routes[no] as v, i (i)}<td style={shade(v)}>{Math.round(v)}</td>{/each}
              </tr>
            {/each}
          </tbody>
        </table>
  </div>
{/if}

<style>
  .headline {
    margin-top: 1.5rem;
  }

  .views {
    margin-top: 2rem;
  }

  h3 {
    margin-top: 2rem;
    margin-bottom: 0.5rem;
  }

  .legend-row {
    display: flex;
    gap: 1.5rem;
    font-size: 1rem;
  }

  .legend-row li {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
  }

  .swatch {
    width: 0.875rem;
    height: 0.875rem;
  }

  .actual {
    background: var(--text);
  }

  .predicted {
    background: var(--accent);
  }

  .totals,
  .routes {
    max-width: 48rem;
    margin-top: 1rem;
    font-size: 1rem;
    line-height: 1.4;
    font-variant-numeric: tabular-nums;
  }

  .totals > li + li {
    margin-top: 1.25rem;
  }

  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 7rem;
    align-items: center;
    gap: 0.75rem;
    margin-top: 0.25rem;
  }

  .routes li {
    display: grid;
    grid-template-columns: 7rem minmax(0, 1fr) 4.5rem;
    align-items: center;
    gap: 0.75rem;
    margin-top: 0.4rem;
  }

  .bar {
    display: block;
    height: 1rem;
    border-radius: 0 4px 4px 0;
  }

  .num {
    text-align: right;
  }

  .pick {
    max-width: 20rem;
    margin-top: 1rem;
  }

  .day {
    max-width: 36rem;
    margin-top: 1rem;
  }

  table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 2px;
    font-size: 1rem;
    line-height: 1.4;
    font-variant-numeric: tabular-nums;
  }

  caption {
    text-align: left;
    font-weight: 600;
  }

  th,
  td {
    padding: 0.25rem;
    text-align: center;
  }

  abbr {
    text-decoration: none;
  }
</style>
