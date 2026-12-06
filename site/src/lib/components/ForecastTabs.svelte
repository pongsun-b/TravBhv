<script>
  /**
   * Model forecasts against actual counts, one model per tab. The Combined tab
   * opens only when both models cover the same festival, route and direction;
   * it compares daily error in percent, since the two models report on
   * different scales.
   */
  import ForecastChart from '#lib/components/ForecastChart.svelte';
  import { forecasts, modelNames, festivalNames } from '#lib/data/holiday-traffic.js';

  /** @typedef {import('#lib/data/holiday-traffic.js').Forecast} Forecast */
  /** @typedef {import('#lib/data/holiday-traffic.js').ModelKey} ModelKey */
  /** @typedef {{ tf: Forecast, rf: Forecast }} ForecastPair  the Transformer and Random Forest forecasts for one festival, route and direction */
  /** @typedef {{ name: string, values: number[], kind: 'actual' | 'pred' | 'baseline', color: string }} ChartLine  one line drawn by ForecastChart */

  const colors = {
    actual: 'var(--ink)',
    transformer: 'var(--accent)',
    randomForest: '#c8682a',
    baseline: 'var(--muted)'
  };

  let festival = $state('songkran');
  let direction = $state('inbound');
  let tab = $state('transformer');

  /** @param {ModelKey} model */
  const find = (model) =>
    forecasts.find((f) => f.model === model && f.festival === festival && f.direction === direction);
  const tf = $derived(find('transformer'));
  const rf = $derived(find('randomForest'));
  /* Same route as well, so a combined chart never mixes two different roads. */
  const both = $derived(tf && rf && tf.route === rf.route ? { tf, rf } : null);

  /** @param {Forecast} f */
  const mape = (f) =>
    (f.actual.reduce((sum, a, i) => sum + Math.abs(f.predicted[i] - a) / a, 0) / f.actual.length) * 100;
  /** @param {Forecast} f */
  const dailyError = (f) => f.actual.map((a, i) => (Math.abs(f.predicted[i] - a) / a) * 100);

  /**
   * @param {Forecast} f
   * @returns {ChartLine[]}
   */
  function linesFor(f) {
    /** @type {ChartLine[]} */
    const out = [
      { name: 'Actual', values: f.actual, kind: 'actual', color: colors.actual },
      { name: `${modelNames[f.model]} forecast`, values: f.predicted, kind: 'pred', color: colors[f.model] }
    ];
    if (f.baseline) out.push({ name: 'Baseline', values: f.baseline, kind: 'baseline', color: colors.baseline });
    return out;
  }

  /** @param {Forecast} f */
  const title = (f) =>
    `${modelNames[f.model]}, ${festivalNames[f.festival]} ${f.year}, Route ${f.route} ${f.direction}`;

  /**
   * Combined view puts both models on one scale: daily error in percent.
   * @param {ForecastPair} pair
   * @returns {ChartLine[]}
   */
  function errorLines(pair) {
    return [
      { name: 'Transformer error', values: dailyError(pair.tf), kind: 'pred', color: colors.transformer },
      { name: 'Random Forest error', values: dailyError(pair.rf), kind: 'pred', color: colors.randomForest }
    ];
  }

  const where = $derived(`${festivalNames[festival]}, ${direction}`);
</script>

<div class="filters">
  <label>
    <span>Festival</span>
    <select bind:value={festival}>
      <option value="songkran">Songkran</option>
      <option value="newYear">New Year</option>
    </select>
  </label>
  <label>
    <span>Direction</span>
    <select bind:value={direction}>
      <option value="inbound">Inbound</option>
      <option value="outbound">Outbound</option>
    </select>
  </label>
</div>

{#snippet modelCard(/** @type {ModelKey} */ model, /** @type {Forecast | undefined} */ f)}
  <article class="card">
    <header class="card__head">
      <h3><i class="dot" style:background={colors[model]}></i>{modelNames[model]}</h3>
      {#if f}<span class="card__mape">MAPE {mape(f).toFixed(1)}%</span>{/if}
    </header>
    {#if f}
      <ForecastChart labels={f.labels} lines={linesFor(f)} unit={f.unit} height={260} caption={title(f)} />
      <p class="src">{f.source}</p>
    {:else}
      <p class="empty">No {modelNames[model]} forecast is published for {where}.</p>
    {/if}
  </article>
{/snippet}

{#snippet combined()}
  {#if both}
    <article class="card card--wide">
      <header class="card__head"><h3>Both models, same festival</h3></header>
      <ForecastChart
        labels={both.tf.labels.length === both.rf.labels.length ? both.tf.labels : both.rf.labels}
        lines={errorLines(both)}
        percent
        height={260}
        caption="Daily error of each model, {where}"
      />
    </article>
  {:else}
    <p class="hold">
      <strong>Combined view.</strong> Shown once both models have a forecast for the same festival,
      route and direction. For {where} there is {tf ? 'a Transformer' : rf ? 'a Random Forest' : 'no'}
      forecast only{tf || rf ? '' : ' yet'}.
    </p>
  {/if}
{/snippet}

<div class="tabs" role="tablist" aria-label="Model">
  <button type="button" role="tab" aria-selected={tab === 'transformer'} onclick={() => (tab = 'transformer')}>Transformer</button>
  <button type="button" role="tab" aria-selected={tab === 'randomForest'} onclick={() => (tab = 'randomForest')}>Random Forest</button>
  <button
    type="button"
    role="tab"
    aria-selected={tab === 'combined'}
    aria-disabled={!both}
    title={both ? '' : 'Needs both models for the same festival'}
    onclick={() => both && (tab = 'combined')}
  >Combined{both ? '' : ' 🔒'}</button>
</div>
{#if tab === 'combined' && both}
  {@render combined()}
{:else if tab === 'randomForest'}
  {@render modelCard('randomForest', rf)}
{:else}
  {@render modelCard('transformer', tf)}
{/if}

<style>
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }

  .tabs button {
    font: inherit;
    font-size: var(--fs-sm);
    padding: 0.4rem 0.85rem;
    border: 1px solid var(--line);
    border-radius: var(--r-control);
    background: transparent;
    color: var(--ink-2);
    cursor: pointer;
  }

  .tabs button[aria-selected='true'] {
    background: var(--accent-soft);
    border-color: var(--accent-line);
    color: var(--accent-ink);
    font-weight: 500;
  }

  .tabs {
    margin-bottom: var(--space-md);
  }

  .tabs button[aria-disabled='true'] {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-md);
    margin-bottom: var(--space-lg);
  }

  .filters label {
    display: grid;
    gap: 0.3rem;
  }

  .filters span {
    font-family: var(--font-mono);
    font-size: var(--fs-meta);
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--muted);
  }

  .filters select {
    font: inherit;
    font-size: var(--fs-sm);
    padding: 0.4rem 0.6rem;
    border: 1px solid var(--line-strong);
    border-radius: var(--r-control);
    background: var(--surface);
    color: var(--ink);
  }

  .card {
    border: 1px solid var(--line);
    border-radius: var(--r-surface);
    background: var(--surface);
    padding: var(--space-lg);
  }

  .card--wide {
    margin-top: var(--space-lg);
  }

  .tabs + .card,
  .tabs + .card--wide {
    margin-top: 0;
  }

  .card__head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--space-sm);
    margin-bottom: var(--space-md);
  }

  .card__head h3 {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .dot {
    width: 0.7rem;
    height: 0.7rem;
    border-radius: 50%;
  }

  .card__mape {
    font-family: var(--font-mono);
    font-size: var(--fs-caption);
    color: var(--ink-2);
  }

  .src {
    margin: var(--space-xs) 0 0;
    font-family: var(--font-mono);
    font-size: var(--fs-meta);
    color: var(--muted);
  }

  .empty,
  .hold {
    margin: 0;
    font-size: var(--fs-sm);
    color: var(--muted);
  }

  .hold {
    margin-top: var(--space-lg);
    padding: var(--space-md) var(--space-lg);
    border: 1px dashed var(--line-strong);
    border-radius: var(--r-surface);
    max-width: var(--measure);
  }

</style>
