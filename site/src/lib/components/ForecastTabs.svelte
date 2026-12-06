<script>
  /**
   * Model forecasts against actual counts, one model at a time. The Combined view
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

  /* Series colours: chart data, readable on both grounds. */
  const colors = {
    actual: 'var(--text)',
    transformer: 'var(--accent)',
    randomForest: 'var(--mode-car)',
    baseline: 'var(--text-2)'
  };

  const uid = $props.id();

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
  /* Combined falls back to the Transformer when a filter change leaves only one model. */
  const view = $derived(tab === 'combined' && !both ? 'transformer' : tab);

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

<div class="ft__filters">
  <div class="field">
    <label for="{uid}-festival">Festival</label>
    <select id="{uid}-festival" bind:value={festival}>
      <option value="songkran">Songkran</option>
      <option value="newYear">New Year</option>
    </select>
  </div>
  <div class="field">
    <label for="{uid}-direction">Direction</label>
    <select id="{uid}-direction" bind:value={direction}>
      <option value="inbound">Inbound</option>
      <option value="outbound">Outbound</option>
    </select>
  </div>
</div>

{#snippet modelCard(/** @type {ModelKey} */ model, /** @type {Forecast | undefined} */ f)}
  <article class="ft__card">
    <h3>{modelNames[model]}</h3>
    {#if f}
      <p class="meta tabular">MAPE {mape(f).toFixed(1)}%</p>
      <ForecastChart labels={f.labels} lines={linesFor(f)} unit={f.unit} height={260} caption={title(f)} />
      <p class="meta">{f.source}</p>
    {:else}
      <p class="hint">No {modelNames[model]} forecast is published for {where}.</p>
    {/if}
  </article>
{/snippet}

{#snippet combined(/** @type {ForecastPair} */ pair)}
  <article class="ft__card">
    <h3>Both models, same festival</h3>
    <ForecastChart
      labels={pair.tf.labels.length === pair.rf.labels.length ? pair.tf.labels : pair.rf.labels}
      lines={errorLines(pair)}
      percent
      height={260}
      caption="Daily error of each model, {where}"
    />
  </article>
{/snippet}

<div class="seg ft__models" role="group" aria-label="Model">
  <button type="button" aria-pressed={view === 'transformer'} onclick={() => (tab = 'transformer')}>Transformer</button>
  <button type="button" aria-pressed={view === 'randomForest'} onclick={() => (tab = 'randomForest')}>Random Forest</button>
  <button
    type="button"
    aria-pressed={view === 'combined'}
    aria-disabled={both ? undefined : 'true'}
    aria-describedby={both ? undefined : `${uid}-combined`}
    onclick={() => both && (tab = 'combined')}
  >Combined</button>
</div>
{#if !both}
  <p class="hint ft__hint" id="{uid}-combined">
    Combined view: shown once both models have a forecast for the same festival, route and direction.
  </p>
{/if}

{#if view === 'combined' && both}
  {@render combined(both)}
{:else if view === 'randomForest'}
  {@render modelCard('randomForest', rf)}
{:else}
  {@render modelCard('transformer', tf)}
{/if}

<style>
  .ft__filters {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem 1.5rem;
  }

  .ft__filters .field {
    flex: 0 1 14rem;
  }

  .ft__models {
    margin-top: 1.5rem;
  }

  .ft__hint {
    margin-top: 0.75rem;
  }

  .ft__card {
    margin-top: 2rem;
  }

  .ft__card > * + * {
    margin-top: 1rem;
  }

  .ft__card > h3 + .meta {
    margin-top: 0.25rem;
  }
</style>
