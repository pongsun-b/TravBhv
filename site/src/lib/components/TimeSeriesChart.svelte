<script>
  /**
   * Line chart for a few short series that share one x axis, such as seven
   * holiday days across several years. One series is in focus; the rest sit
   * behind it in a muted tone for context. Plain SVG, no chart library.
   */
  /**
   * @type {{
   *   data: import('#lib/data/holiday-traffic.js').HolidaySeries,
   *   compact?: boolean
   * }}
   */
  let { data, compact = false } = $props();

  const W = 720;
  const H = $derived(compact ? 220 : 340);
  const pad = { t: 16, r: 16, b: 34, l: 56 };

  // Cast the initial values: an annotated null would narrow to null in the $derived and handlers below.
  let focusYear = $state(/** @type {number | null} */ (null));
  const focus = $derived(
    data.series.find((s) => s.year === focusYear) ?? data.series[data.series.length - 1]
  );
  let hover = $state(/** @type {number | null} */ (null));

  const max = $derived(Math.max(...data.series.flatMap((s) => s.values)));
  const yMax = $derived(Math.ceil(max / 20000) * 20000);
  const ticks = $derived(Array.from({ length: yMax / 20000 + 1 }, (_, i) => i * 20000));

  /** @param {number} i index of a day in data.days */
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / (data.days.length - 1);
  /** @param {number} v a daily count */
  const y = (v) => H - pad.b - (v / yMax) * (H - pad.t - pad.b);
  /** @param {number[]} values one count per day */
  const path = (values) => values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join('');
  /** @param {number} v */
  const fmt = (v) => v.toLocaleString('en-US');
  /** @param {number} v */
  const short = (v) => (v === 0 ? '0' : `${v / 1000}k`);
</script>

<figure class="ts">
  <div class="ts__years" role="group" aria-label="Year in focus">
    {#each data.series as s (s.year)}
      <button
        type="button"
        class="chip"
        aria-pressed={s.year === focus.year}
        onclick={() => (focusYear = s.year)}>{s.year}</button
      >
    {/each}
  </div>

  <svg viewBox="0 0 {W} {H}" role="img" aria-label="{data.title}, {focus.year}">
    {#each ticks as t (t)}
      <line class="grid" x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} />
      <text class="axis" x={pad.l - 10} y={y(t)} text-anchor="end" dominant-baseline="middle">{short(t)}</text>
    {/each}
    {#each data.days as d, i (d)}
      <text class="axis" x={x(i)} y={H - pad.b + 20} text-anchor="middle">{d}</text>
    {/each}

    {#each data.series as s (s.year)}
      {#if s.year !== focus.year}
        <path class="line line--context" d={path(s.values)} />
      {/if}
    {/each}
    <path class="line line--focus" d={path(focus.values)} />

    {#each focus.values as v, i (i)}
      <circle
        class="dot"
        class:dot--on={hover === i}
        cx={x(i)}
        cy={y(v)}
        r={hover === i ? 6 : 4}
        role="presentation"
        onpointerenter={() => (hover = i)}
        onpointerleave={() => (hover = null)}
      />
    {/each}

    {#if hover !== null}
      {@const v = focus.values[hover]}
      {@const tx = Math.min(Math.max(x(hover), pad.l + 60), W - pad.r - 60)}
      <g class="tip" transform="translate({tx},{y(v) - 16})">
        <rect x="-60" y="-28" width="120" height="26" rx="4" />
        <text x="0" y="-11" text-anchor="middle">{fmt(v)}</text>
      </g>
    {/if}
  </svg>


  <!-- The same numbers as a table, for screen readers and for reading exact values. -->
  <table class="sr-only">
    <caption>{data.title}, {focus.year}</caption>
    <tbody>
      {#each data.days as d, i (d)}
        <tr><th scope="row">{d}</th><td>{fmt(focus.values[i])}</td></tr>
      {/each}
    </tbody>
  </table>
  <figcaption>
    <strong>{data.title}, {focus.year}.</strong>
    {data.where}, {data.unit}. Other years shown faintly for comparison.
  </figcaption>
</figure>

<style>
  .ts {
    margin: 0;
  }

  .ts__years {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-bottom: var(--space-md);
  }

  .chip {
    font: inherit;
    font-family: var(--font-mono);
    font-size: var(--fs-meta);
    padding: 0.3rem 0.6rem;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: transparent;
    color: var(--ink-2);
    cursor: pointer;
  }

  .chip[aria-pressed='true'] {
    background: var(--accent);
    border-color: var(--accent);
    color: #fff;
  }

  svg {
    width: 100%;
    height: auto;
    display: block;
    overflow: visible;
  }

  .grid {
    stroke: var(--line);
  }

  .axis {
    font-family: var(--font-mono);
    font-size: 12px;
    fill: var(--muted);
  }

  .line {
    fill: none;
    stroke-linejoin: round;
    stroke-linecap: round;
  }

  .line--context {
    stroke: var(--line-strong);
    stroke-width: 1.2;
  }

  .line--focus {
    stroke: var(--accent);
    stroke-width: 2.5;
  }

  .dot {
    fill: var(--surface);
    stroke: var(--accent);
    stroke-width: 2;
    cursor: default;
  }

  .dot--on {
    fill: var(--accent);
  }

  .tip rect {
    fill: var(--ink);
  }

  .tip text {
    fill: var(--surface);
    font-family: var(--font-mono);
    font-size: 13px;
  }

  figcaption {
    margin-top: var(--space-sm);
    font-size: var(--fs-sm);
    color: var(--ink-2);
    max-width: var(--measure);
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
</style>
