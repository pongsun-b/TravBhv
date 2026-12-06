<script>
  /**
   * Several lines over one shared x axis: actual against predicted, or the
   * daily error of two models. Plain SVG; values are listed in a hidden table
   * for screen readers.
   */
  /**
   * One line on the chart. kind is 'actual', 'pred' or 'baseline' and picks the
   * swatch and line style for that kind; it stays a plain string so callers can build
   * their line arrays without literal types.
   * @typedef {{ name: string, values: number[], kind: string, color: string }} ChartLine
   */
  /**
   * @type {{
   *   labels: string[],
   *   lines: ChartLine[],
   *   unit?: string,
   *   height?: number,
   *   percent?: boolean,
   *   caption?: string
   * }}
   */
  let { labels, lines, unit = '', height = 300, percent = false, caption = '' } = $props();

  /*
   * The SVG is drawn at the width of its figure, one unit to one pixel, so the axis
   * text stays at 16 px on a phone. 720 is the width before the figure is measured.
   */
  let figureWidth = $state(0);
  const W = $derived(figureWidth || 720);
  /* The right pad leaves room for half of the last day label. */
  const pad = { t: 14, r: 30, b: 36, l: 60 };

  const all = $derived(lines.flatMap((l) => l.values));
  const step = $derived(niceStep(Math.max(...all)));
  const yMax = $derived(Math.ceil(Math.max(...all) / step) * step);
  const ticks = $derived(Array.from({ length: Math.round(yMax / step) + 1 }, (_, i) => i * step));
  /* Every second day label when the full set would crowd the axis. */
  const labelEvery = $derived(W / labels.length < 56 ? 2 : 1);

  /**
   * @param {number} max the largest value on the chart
   * @returns {number} a round tick step that gives about four ticks
   */
  function niceStep(max) {
    const raw = max / 4;
    const mag = 10 ** Math.floor(Math.log10(raw));
    return [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  }

  /** @param {number} i index of a label */
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(labels.length - 1, 1);
  /** @param {number} v a value on the y axis */
  const y = (v) => height - pad.b - (v / yMax) * (height - pad.t - pad.b);
  /** @param {number[]} vals one value per label */
  const d = (vals) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join('');
  /** @param {number} v */
  const fmt = (v) =>
    percent ? `${v.toFixed(1)}%` : v >= 1000 ? Math.round(v).toLocaleString('en-US') : v.toFixed(1);
  /** @param {number} v */
  const tick = (v) => (percent ? `${v}%` : v >= 1000 ? `${v / 1000}k` : `${v}`);

  let hover = $state(-1);
</script>

{#snippet swatch(/** @type {ChartLine} */ l)}
  <svg class="sw sw--{l.kind}" style:--c={l.color} width="36" height="12" viewBox="0 0 36 12" aria-hidden="true">
    <line x1="0" x2="36" y1="6" y2="6" />
  </svg>
{/snippet}

<figure class="fc" bind:clientWidth={figureWidth}>
  <ul class="fc__legend">
    {#each lines as l (l.name)}
      <li>{@render swatch(l)}{l.name}</li>
    {/each}
  </ul>

  <svg class="fc__plot" viewBox="0 0 {W} {height}" role="img" aria-label={caption}>
    {#each ticks as t (t)}
      <line class="grid" x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} />
      <text class="axis" x={pad.l - 10} y={y(t)} text-anchor="end" dominant-baseline="middle">{tick(t)}</text>
    {/each}
    {#each labels as lab, i (lab)}
      {#if i % labelEvery === 0}
        <text class="axis" x={x(i)} y={height - pad.b + 22} text-anchor="middle">{lab}</text>
      {/if}
      <rect
        class="hit"
        x={x(i) - (W - pad.l - pad.r) / labels.length / 2}
        y={pad.t}
        width={(W - pad.l - pad.r) / labels.length}
        height={height - pad.t - pad.b}
        role="presentation"
        onpointerenter={() => (hover = i)}
        onpointerleave={() => (hover = -1)}
      />
    {/each}

    {#if hover >= 0}
      <line class="cursor" x1={x(hover)} x2={x(hover)} y1={pad.t} y2={height - pad.b} />
    {/if}

    {#each lines as l (l.name)}
      <path class="ln ln--{l.kind}" style:--c={l.color} d={d(l.values)} />
      {#each l.values as v, i (i)}
        <circle class="pt" style:--c={l.color} cx={x(i)} cy={y(v)} r={hover === i ? 4.5 : 2.5} />
      {/each}
    {/each}
  </svg>

  {#if hover >= 0}
    <div class="fc__readout" aria-live="polite">
      <strong>{labels[hover]}</strong>
      {#each lines as l (l.name)}
        <span>{@render swatch(l)}{l.name} {fmt(l.values[hover])}</span>
      {/each}
    </div>
  {:else}
    <div class="fc__readout fc__readout--idle">Hover the chart to read each day.</div>
  {/if}

  <!--
    A table keeps its content width whatever width it is given, so the hidden
    table pushed phones into sideways scroll. The 1px wrapper clips it instead.
  -->
  <div class="visually-hidden">
    <table>
      <caption>{caption}</caption>
      <thead><tr><th scope="col">Day</th>{#each lines as l (l.name)}<th scope="col">{l.name}</th>{/each}</tr></thead>
      <tbody>
        {#each labels as lab, i (lab)}
          <tr><th scope="row">{lab}</th>{#each lines as l (l.name)}<td>{fmt(l.values[i])}</td>{/each}</tr>
        {/each}
      </tbody>
    </table>
  </div>

  {#if caption || unit}
    <figcaption>{caption}{unit ? `. ${unit}` : ''}.</figcaption>
  {/if}
</figure>

<style>
  .fc__legend {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1.5rem;
    margin-bottom: 0.75rem;
    font-size: 1rem;
    line-height: 1.5;
  }

  .fc__legend li,
  .fc__readout span {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
  }

  .sw {
    flex: none;
  }

  .sw line {
    stroke: var(--c);
    stroke-width: 2.5;
  }

  .sw--baseline line {
    stroke-width: 1.5;
    stroke-dasharray: 5 4;
  }

  .fc__plot {
    width: 100%;
    height: auto;
  }

  .grid,
  .cursor {
    stroke: var(--text-2);
    stroke-width: 1;
  }

  .axis {
    font-family: var(--font);
    font-size: 16px;
    font-variant-numeric: tabular-nums;
    fill: var(--text-2);
  }

  .hit {
    fill: transparent;
  }

  .ln {
    fill: none;
    stroke: var(--c);
    stroke-width: 2.5;
    stroke-linejoin: round;
    stroke-linecap: round;
    pointer-events: none;
  }

  .ln--baseline {
    stroke-width: 1.5;
    stroke-dasharray: 5 4;
  }

  .pt {
    fill: var(--c);
    pointer-events: none;
  }

  .fc__readout {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem 1.25rem;
    min-height: 1.6rem;
    margin-top: 0.5rem;
    font-size: 1rem;
    line-height: 1.5;
    font-variant-numeric: tabular-nums;
  }

  .fc__readout--idle {
    color: var(--text-2);
  }
</style>
