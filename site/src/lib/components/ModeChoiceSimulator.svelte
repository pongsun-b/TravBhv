<script>
  /*
    Illustrative mode-choice simulator.
    A multinomial logit over five modes with plausible, hand-set coefficients.
    It is a teaching model with no calibration for Bangkok: it shows how time, cost, access,
    weather and value of time trade off.
  */
  import { onDestroy } from 'svelte';
  import { portal } from '#lib/actions/portal.js';

  const VOT = { low: 60, middle: 120, high: 260 }; // THB per hour
  const INCOME_LABEL = { low: 'Low', middle: 'Middle', high: 'High' };

  const WEATHER = {
    dry: { label: 'Dry', walk: 1.0, ride: 1.0, wait: 0, walkPenalty: 0, motoPenalty: 0, busPenalty: 0 },
    light: { label: 'Light rain', walk: 1.15, ride: 1.25, wait: 2, walkPenalty: 4, motoPenalty: 3, busPenalty: 1 },
    heavy: { label: 'Heavy rain', walk: 1.4, ride: 1.6, wait: 5, walkPenalty: 7, motoPenalty: 5, busPenalty: 2 }
  };

  /** @typedef {keyof typeof WEATHER} Weather */
  /** @typedef {keyof typeof VOT} Income */

  const PRESETS = /** @satisfies {{ id: string, label: string, distance: number, accessWalk: number, weather: Weather, income: Income }[]} */ ([
    { id: 'commute', label: 'Inner-city commute', distance: 9, accessWalk: 7, weather: 'dry', income: 'middle' },
    { id: 'rainy', label: 'Rainy evening', distance: 12, accessWalk: 11, weather: 'heavy', income: 'middle' },
    { id: 'suburb', label: 'Suburban trip', distance: 24, accessWalk: 15, weather: 'dry', income: 'high' }
  ]);

  let distance = $state(10);
  let accessWalk = $state(8);
  let weather = $state(/** @type {Weather} */ ('dry'));
  let income = $state(/** @type {Income} */ ('middle'));
  let activePreset = $state(/** @type {string | null} */ (null));

  const SCALE = 45; // THB per unit of utility

  /**
   * @param {number} d trip distance in km
   * @param {number} access walk to the stop or station, in minutes
   * @param {Weather} wx
   * @param {Income} inc
   */
  function compute(d, access, wx, inc) {
    const w = WEATHER[wx];
    const votMin = VOT[inc] / 60;
    const accessTime = access * w.walk;
    const transfer = d > 18 ? 6 : 0;

    const specs = [
      {
        id: 'rail',
        name: 'Urban rail',
        cls: 'm-rail',
        available: d >= 3,
        unavailableReason: 'Below 3 km a rail trip is slower than walking straight there.',
        cost: 17 + 2.2 * Math.max(0, d - 3),
        constant: 0.25,
        time: () => ({
          ivt: (d / 35) * 60 + transfer,
          wait: 3 + w.wait,
          access: accessTime,
          egress: 2
        })
      },
      {
        id: 'car',
        name: 'Car',
        cls: 'm-car',
        available: true,
        cost: 4.5 * d + 30,
        constant: 0.15,
        time: () => ({ ivt: (d / 20) * 60 * w.ride, wait: 3, access: 2, egress: 0 })
      },
      {
        id: 'bus',
        name: 'Bus',
        cls: 'm-bus',
        available: true,
        cost: 8,
        constant: -0.35,
        time: () => ({
          ivt: (d / 14) * 60 * w.ride + w.busPenalty,
          wait: 8 + w.wait,
          access: accessTime,
          egress: 0
        })
      },
      {
        id: 'moto',
        name: 'Motorcycle taxi',
        cls: 'm-moto',
        available: true,
        cost: 10 + 7 * Math.max(0, d - 1),
        constant: 0,
        time: () => ({
          ivt: (d / 22) * 60 * w.ride + w.motoPenalty,
          wait: 2,
          access: accessTime,
          egress: 0
        })
      },
      {
        id: 'walk',
        name: 'Walk',
        cls: 'm-walk',
        available: d <= 2.5,
        unavailableReason: 'Walking is treated as an option only up to 2.5 km.',
        cost: 0,
        constant: -0.6,
        time: () => ({ ivt: (d / 4) * 60 * w.walk + w.walkPenalty, wait: 0, access: 0, egress: 0 })
      }
    ];

    const rows = specs.map((s) => {
      if (!s.available) {
        return { ...s, time: null, cost: null, genCost: null, util: null, share: 0 };
      }
      const part = s.time();
      const total = part.ivt + part.wait + part.access + part.egress;
      const genCost = votMin * total + s.cost;
      const util = s.constant - genCost / SCALE;
      return { ...s, time: total, genCost, util, share: 0 };
    });

    const live = rows.filter((r) => r.available);
    const maxUtil = Math.max(...live.map((r) => r.util ?? -Infinity));
    const exps = rows.map((r) => (r.available && r.util !== null ? Math.exp(r.util - maxUtil) : 0));
    const sum = exps.reduce((a, b) => a + b, 0);
    rows.forEach((r, i) => {
      r.share = exps[i] / sum;
    });

    const ranked = [...rows].filter((r) => r.available).sort((a, b) => b.share - a.share);

    return { rows, ranked, totalTime: d, votMin };
  }

  let model = $derived(compute(distance, accessWalk, weather, income));
  let leader = $derived(model.ranked[0]);

  let summary = $derived(
    'At ' +
      distance.toFixed(1) +
      ' km, with ' +
      accessWalk +
      (accessWalk === 1 ? ' minute' : ' minutes') +
      ' of walking to the nearest stop, ' +
      leader.name.toLowerCase() +
      ' leads with ' +
      Math.round(leader.share * 100) +
      ' percent of trips under ' +
      WEATHER[weather].label.toLowerCase() +
      ' conditions and a ' +
      INCOME_LABEL[income].toLowerCase() +
      ' value of time.'
  );

  /** @param {number} n */
  function pct(n) {
    return Math.round(n * 100);
  }

  /** @param {number | null} n unavailable modes have no time */
  function mins(n) {
    if (n === null) return '';
    return n.toFixed(1) + ' min';
  }

  /** @param {number | null} n */
  function baht(n) {
    if (n === null) return '';
    return '฿' + Math.round(n);
  }

  /* Both bars draw all five segments, keyed by mode, so a preset can move the widths. */
  let segments = $derived(
    model.rows.map((r) => {
      const on = r.available && r.share > 0.0005;
      return {
        id: r.id,
        on,
        flex: (on ? r.share : 0) + ' 1 0',
        title: r.name + ': ' + pct(r.share) + '%'
      };
    })
  );
  /* The strip keeps the modes in a fixed order, so only the numbers change while a slider moves. */
  let stripRows = $derived(model.rows.filter((r) => r.available && r.share > 0.0005));

  /* A preset moves the bars over 200 ms. Slider drags stay instant. */
  let moving = $state(false);
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let movingTimer;

  /** @param {(typeof PRESETS)[number]} p */
  function applyPreset(p) {
    moving = true;
    clearTimeout(movingTimer);
    movingTimer = setTimeout(() => (moving = false), 260);
    distance = p.distance;
    accessWalk = p.accessWalk;
    weather = p.weather;
    income = p.income;
    activePreset = p.id;
  }

  function reset() {
    distance = 10;
    accessWalk = 8;
    weather = 'dry';
    income = 'middle';
    activePreset = null;
  }

  /* Copy result keeps its width: its three labels share one cell and fade into each other. The
     button's name stays "Copy result", and a status line tells screen readers whether the copy worked. */
  let copyState = $state(/** @type {'idle' | 'done' | 'fail'} */ ('idle'));
  let copyStatus = $state('');
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let copyTimer;

  /** @param {boolean} ok */
  function copied(ok) {
    copyState = ok ? 'done' : 'fail';
    copyStatus = ok ? 'Result copied' : 'Copy failed';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copyState = 'idle';
      copyStatus = '';
    }, 2000);
  }

  function copyResult() {
    const text =
      summary +
      '\n' +
      model.ranked
        .map((r) => r.name + ': ' + pct(r.share) + '% (' + mins(r.time) + ', ' + baht(r.cost) + ')')
        .join('\n');
    if (!navigator.clipboard?.writeText) {
      copied(false);
      return;
    }
    navigator.clipboard.writeText(text).then(
      () => copied(true),
      () => copied(false)
    );
  }

  /* On a phone the result sits below the controls. While the controls are on screen and neither the
     Reset and Copy result buttons nor the result bar are, a strip at the bottom of the window repeats
     each mode's share and the bar. It repeats what the result says, so screen readers skip it. */
  let controlsEl = $state(/** @type {HTMLElement | undefined} */ (undefined));
  let actionsEl = $state(/** @type {HTMLElement | undefined} */ (undefined));
  let outputEl = $state(/** @type {HTMLElement | undefined} */ (undefined));
  let barEl = $state(/** @type {HTMLElement | undefined} */ (undefined));
  let stripShown = $state(false);
  /* The observers report once on load, and the strip is simply there; after that it slides. */
  let instant = $state(true);

  $effect(() => {
    const controls = controlsEl;
    const buttons = actionsEl;
    const output = outputEl;
    const bar = barEl;
    if (!controls || !buttons || !output || !bar || !('IntersectionObserver' in window)) return;

    /** @type {Record<'controls' | 'buttons' | 'bar', boolean>} */
    const seen = { controls: false, buttons: false, bar: false };
    // True in one column only, where the result sits below the controls.
    const stacked = () =>
      output.getBoundingClientRect().top >= controls.getBoundingClientRect().bottom - 1;
    const place = () => {
      stripShown = seen.controls && !seen.buttons && !seen.bar && stacked();
    };
    /** @type {[HTMLElement, keyof typeof seen][]} */
    const watched = [
      [controls, 'controls'],
      [buttons, 'buttons'],
      [bar, 'bar']
    ];
    const observers = watched.map(([el, key]) => {
      const io = new IntersectionObserver((entries) => {
        seen[key] = entries[entries.length - 1].isIntersecting;
        place();
      });
      io.observe(el);
      return io;
    });
    window.addEventListener('resize', place);
    const timer = setTimeout(() => (instant = false), 300);

    return () => {
      for (const io of observers) io.disconnect();
      window.removeEventListener('resize', place);
      clearTimeout(timer);
    };
  });

  onDestroy(() => {
    clearTimeout(movingTimer);
    clearTimeout(copyTimer);
  });
</script>

<div class="sim" data-sim>
  <div class="sim__controls" bind:this={controlsEl}>
    <div class="seg" role="group" aria-label="Example trips">
      {#each PRESETS as p (p.id)}
        <button
          type="button"
          data-preset={p.id}
          aria-pressed={activePreset === p.id}
          onclick={() => applyPreset(p)}>{p.label}</button
        >
      {/each}
    </div>

    <div class="field">
      <div class="field__row">
        <label for="sim-distance">Trip distance</label>
        <output for="sim-distance" data-out="distance">{distance.toFixed(1)} km</output>
      </div>
      <input
        id="sim-distance"
        type="range"
        min="1"
        max="30"
        step="0.5"
        bind:value={distance}
        aria-describedby="sim-distance-hint"
        oninput={() => (activePreset = null)}
      />
      <p class="hint" id="sim-distance-hint">Door to door, one way.</p>
    </div>

    <div class="field">
      <div class="field__row">
        <label for="sim-walk">Walk to the nearest stop or station</label>
        <output for="sim-walk" data-out="walk">{accessWalk} min</output>
      </div>
      <input
        id="sim-walk"
        type="range"
        min="0"
        max="30"
        step="1"
        bind:value={accessWalk}
        aria-describedby="sim-walk-hint"
        oninput={() => (activePreset = null)}
      />
      <p class="hint" id="sim-walk-hint">The cost of reaching the service (the first mile).</p>
    </div>

    <fieldset class="field">
      <legend>Weather</legend>
      <div class="seg seg--radio">
        {#each Object.entries(WEATHER) as [key, cfg] (key)}
          <label>
            <input
              type="radio"
              name="sim-weather"
              value={key}
              bind:group={weather}
              onchange={() => (activePreset = null)}
            /><span>{cfg.label}</span>
          </label>
        {/each}
      </div>
    </fieldset>

    <fieldset class="field">
      <legend>Value of time</legend>
      <div class="seg seg--radio">
        {#each Object.entries(INCOME_LABEL) as [key, label] (key)}
          <label>
            <input
              type="radio"
              name="sim-income"
              value={key}
              bind:group={income}
              onchange={() => (activePreset = null)}
            /><span>{label}</span>
          </label>
        {/each}
      </div>
      <p class="hint">Raise it for a traveler who will pay more to save time.</p>
    </fieldset>

    <p class="actions" bind:this={actionsEl}>
      <button type="button" class="btn" data-reset onclick={reset}>Reset</button>
      <button
        type="button"
        class="btn btn--swap"
        data-copy
        data-state={copyState}
        onclick={copyResult}
        ><span data-for="idle">Copy result</span><span data-for="done" aria-hidden="true">Copied</span
        ><span data-for="fail" aria-hidden="true">Copy failed</span></button
      >
      <span class="visually-hidden" role="status">{copyStatus}</span>
    </p>
  </div>

  <div class="sim__output panel on-surface" bind:this={outputEl}>
    <h3>Share of trips by mode</h3>
    <p class="sim__summary" aria-live="polite" data-summary>{summary}</p>

    <div
      class="share-bar"
      class:is-moving={moving}
      role="img"
      data-bar
      aria-label={summary}
      bind:this={barEl}
    >
      {#each segments as seg (seg.id)}
        <span
          hidden={!seg.on}
          style:flex={seg.flex}
          style:background="var(--mode-{seg.id})"
          title={seg.title}
        ></span>
      {/each}
    </div>

    <ul class="sim__legend" data-legend>
      {#each model.ranked as row (row.id)}
        <li>
          <span class="swatch" aria-hidden="true" style:background="var(--mode-{row.id})"
          ></span><span>{row.name}</span><span class="n">{pct(row.share)}%</span>
        </li>
      {/each}
    </ul>

    <p class="sim__caveat">
      Time is the time in the vehicle, plus waiting, plus the walk to the stop or station. Shares
      come from a multinomial logit model of generalized cost, with coefficients set by hand.
    </p>

    <!-- The wrapper carries a tabindex on purpose: a horizontally scrollable region must be
         reachable by keyboard (WCAG 2.1.1), so it is a focusable, named region. -->
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="table-scroll" role="region" aria-label="Generalized cost of each mode" tabindex="0">
      <table class="data-table">
        <caption>Generalized cost of each mode, with illustrative values</caption>
        <thead>
          <tr>
            <th scope="col">Mode</th>
            <th scope="col" class="n">Time</th>
            <th scope="col" class="n">Fare</th>
            <th scope="col" class="n">Share</th>
          </tr>
        </thead>
        <tbody data-rows>
          {#each model.rows as row (row.id)}
            <tr>
              <th scope="row">{row.name}</th>
              {#if row.available}
                <td class="n">{mins(row.time)}</td>
                <td class="n">{baht(row.cost)}</td>
                <td class="n">{pct(row.share)}%</td>
              {:else}
                <td class="n off" colspan="3">{row.unavailableReason}</td>
              {/if}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>

  <!-- The phone result strip. The portal moves it to the end of <body>, out of main. -->
  <div
    class="sim-strip"
    class:is-shown={stripShown}
    aria-hidden="true"
    data-instant={instant ? '' : undefined}
    use:portal
  >
    <ul class="sim-strip__keys">
      {#each stripRows as row (row.id)}
        <li>
          <span class="swatch" style:background="var(--mode-{row.id})"></span><span
            >{row.name} <b>{pct(row.share)}%</b></span
          >
        </li>
      {/each}
    </ul>
    <div class="share-bar" class:is-moving={moving}>
      {#each segments as seg (seg.id)}
        <span hidden={!seg.on} style:flex={seg.flex} style:background="var(--mode-{seg.id})"></span>
      {/each}
    </div>
  </div>
</div>

<style>
  .sim {
    display: grid;
    gap: 2.5rem 3.5rem;
  }

  .sim__controls {
    display: grid;
    gap: 1.5rem;
    align-content: start;
  }

  .sim__controls .actions {
    margin-top: 0;
  }

  .sim__output {
    gap: 1.25rem;
  }

  .sim__output h3 {
    margin-bottom: 0;
  }

  .sim__summary {
    font-size: 1.375rem;
    line-height: 1.45;
  }

  .share-bar {
    display: flex;
    gap: 2px;
    height: 3rem;
    overflow: hidden;
    border-radius: 4px;
  }

  .share-bar span {
    min-width: 2px;
  }

  /* Only a preset animates the bars; .is-moving is on for 260 ms. */
  .share-bar.is-moving span {
    transition: flex-grow 200ms var(--ease-out);
  }

  .sim__legend {
    display: grid;
    gap: 0.4rem;
  }

  .sim__legend li {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.6rem;
  }

  .sim__legend .n {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .swatch {
    flex: none;
    width: 1.25rem;
    height: 1.25rem;
  }

  .data-table .off {
    text-align: left;
  }

  /* Copy result: the three labels share one grid cell, so the width stays constant, and the label
     that matches data-state fades in over 150 ms. */
  .btn--swap {
    display: inline-grid;
    place-items: center;
  }

  .btn--swap > span {
    grid-area: 1 / 1;
    opacity: 0;
    transition: opacity 150ms ease;
  }

  .btn--swap[data-state='idle'] > [data-for='idle'],
  .btn--swap[data-state='done'] > [data-for='done'],
  .btn--swap[data-state='fail'] > [data-for='fail'] {
    opacity: 1;
  }

  /* The strip slides up over 220 ms and down over 160 ms. It sits under the phone header (z-index 40). */
  .sim-strip {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 30;
    display: grid;
    gap: 0.5rem;
    padding: 0.75rem var(--gutter) calc(0.75rem + env(safe-area-inset-bottom));
    background: var(--surface);
    color: var(--surface-text);
    transform: translateY(100%);
    visibility: hidden;
    transition:
      transform 160ms var(--ease-out),
      visibility 0s linear 160ms;
  }

  .sim-strip.is-shown {
    transform: none;
    visibility: visible;
    transition:
      transform 220ms var(--ease-out),
      visibility 0s;
  }

  .sim-strip[data-instant] {
    transition: none;
  }

  .sim-strip__keys {
    display: flex;
    flex-wrap: wrap;
    gap: 0.1rem 1.1rem;
    max-width: none;
    font-size: 1rem;
    line-height: 1.45;
    font-variant-numeric: tabular-nums;
  }

  .sim-strip__keys li {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
  }

  .sim-strip__keys .swatch {
    width: 0.875rem;
    height: 0.875rem;
  }

  .sim-strip .share-bar {
    height: 1rem;
    border-radius: 3px;
  }

  @container (min-width: 60rem) {
    .sim {
      grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
      align-items: start;
    }
  }

  /* Reduced motion: the bars jump, and the strip fades instead of sliding. */
  @media (prefers-reduced-motion: reduce) {
    .share-bar.is-moving span {
      transition: none;
    }

    .sim-strip {
      transform: none;
      opacity: 0;
      transition:
        opacity 150ms ease,
        visibility 0s linear 150ms;
    }

    .sim-strip.is-shown {
      opacity: 1;
      transition:
        opacity 150ms ease,
        visibility 0s;
    }
  }
</style>
