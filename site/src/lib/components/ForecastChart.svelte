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

  const W = 720;
  const pad = { t: 14, r: 14, b: 34, l: 60 };

  const all = $derived(lines.flatMap((l) => l.values));
  const step = $derived(niceStep(Math.max(...all)));
  const yMax = $derived(Math.ceil(Math.max(...all) / step) * step);
  const ticks = $derived(Array.from({ length: Math.round(yMax / step) + 1 }, (_, i) => i * step));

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

<figure class="fc">
  <ul class="fc__legend">
    {#each lines as l (l.name)}
      <li><i class="sw sw--{l.kind}" style:--c={l.color}></i>{l.name}</li>
    {/each}
  </ul>

  <svg viewBox="0 0 {W} {height}" role="img" aria-label={caption}>
    {#each ticks as t (t)}
      <line class="grid" x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} />
      <text class="axis" x={pad.l - 10} y={y(t)} text-anchor="end" dominant-baseline="middle">{tick(t)}</text>
    {/each}
    {#each labels as lab, i (lab)}
      <text class="axis" x={x(i)} y={height - pad.b + 20} text-anchor="middle">{lab}</text>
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
        <span><i class="sw sw--{l.kind}" style:--c={l.color}></i>{l.name} {fmt(l.values[hover])}</span>
      {/each}
    </div>
  {:else}
    <div class="fc__readout fc__readout--idle">Hover the chart to read each day.</div>
  {/if}

  <!--
    A table keeps its content width whatever width it is given, so the hidden
    table pushed phones into sideways scroll. The 1px wrapper clips it instead.
  -->
  <div class="sr-only">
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
  .fc {
    margin: 0;
  }

  .fc__legend {
    list-style: none;
    margin: 0 0 var(--space-sm);
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1.1rem;
    font-size: var(--fs-caption);
    color: var(--ink-2);
  }

  .fc__legend li,
  .fc__readout span {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }

  .sw {
    width: 1.2rem;
    height: 0;
    border-top: 2.5px solid var(--c);
  }

  .sw--baseline {
    border-top-style: dashed;
    border-top-width: 1.5px;
  }

  svg {
    width: 100%;
    height: auto;
    display: block;
  }

  .grid {
    stroke: var(--line);
  }

  .axis {
    font-family: var(--font-mono);
    font-size: 12px;
    fill: var(--muted);
  }

  .hit {
    fill: transparent;
  }

  .cursor {
    stroke: var(--line-strong);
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
    gap: 0.3rem 1rem;
    min-height: 1.6rem;
    margin-top: var(--space-xs);
    font-family: var(--font-mono);
    font-size: var(--fs-caption);
    color: var(--ink-2);
  }

  .fc__readout--idle {
    color: var(--muted);
  }

  figcaption {
    margin-top: var(--space-xs);
    font-size: var(--fs-caption);
    color: var(--muted);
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
