<script>
  import ModeChoiceSimulator from '#lib/components/ModeChoiceSimulator.svelte';
  import { resolve } from '$app/paths';
  import SectionHead from '#lib/components/SectionHead.svelte';

  const inputs = [
    {
      name: 'Trip distance',
      detail: 'Door to door, one way. It sets the time in the vehicle for every mode.'
    },
    {
      name: 'Walk to the nearest stop',
      detail: 'Rail, bus and motorcycle taxi pay it, and rain makes it longer. The car pays a fixed 2 minutes.'
    },
    {
      name: 'Weather',
      detail:
        'Changes walking and riding times, adds waiting time, and penalizes exposed modes more than enclosed ones.'
    },
    {
      name: 'Value of time',
      detail: 'Converts minutes into money. Raise it for a traveler who pays to save time.'
    }
  ];

  const modes = [
    { name: 'Urban rail', rule: 'Available from 3 km. A fixed 3 minute wait, 2 minutes to leave the station, and a transfer penalty beyond 18 km.' },
    { name: 'Bus', rule: 'Always available. The longest time in the vehicle and waiting, and the lowest fare.' },
    { name: 'Motorcycle taxi', rule: 'Always available. Fast, exposed to the weather, and priced per kilometer.' },
    { name: 'Car', rule: 'Always available. Costs fuel and parking, and is slowed by rain and congestion.' },
    { name: 'Walk', rule: 'Treated as an option only up to 2.5 km.' }
  ];
</script>

<svelte:head>
  <title>Mode-choice Simulator · TBRG</title>
  <meta
    name="description"
    content="An interactive mode-choice model: set the trip distance, the walk to the station, the weather and the value of time, and see each mode's share of trips for rail, bus, motorcycle taxi, car and walking."
  />
</svelte:head>

<section class="wrap page-head">
  <p class="meta">Interactive tool</p>
  <h1>Mode-choice Simulator</h1>
  <p class="lede">
    A small model of how one traveler might choose between five ways to make a trip (their mode
    choice). Change the conditions and see how the trade-offs between time, money, access and
    comfort shift.
  </p>
</section>

<section class="section">
  <div class="wrap">
    <ModeChoiceSimulator />
  </div>
</section>

<section class="section">
  <div class="wrap two-col">
    <div>
      <SectionHead title="What each control does" level={3} />
      <dl class="detail">
        {#each inputs as item (item.name)}
          <div>
            <dt>{item.name}</dt>
            <dd>{item.detail}</dd>
          </div>
        {/each}
      </dl>
    </div>
    <div>
      <SectionHead title="How each mode behaves" level={3} />
      <dl class="detail">
        {#each modes as mode (mode.name)}
          <div>
            <dt>{mode.name}</dt>
            <dd>{mode.rule}</dd>
          </div>
        {/each}
      </dl>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="caveat">
      <h2>Limits of this model</h2>
      <p>
        The model is a multinomial logit on generalized cost. Generalized cost is travel time valued
        in money, plus the fare, plus a small constant for each mode (an alternative-specific
        constant). The coefficients, fares, speeds and value-of-time levels are set by hand to be
        plausible for Bangkok. No survey data went into them, so the results illustrate how the
        model behaves and are not a forecast.
      </p>
      <p>
        The group's mode-choice research uses travel surveys, mobile data and discrete choice
        estimation. <a href={resolve('research/')}>Read how the research works</a>, or
        <a href={resolve('publications/')}>see the published papers</a>.
      </p>
    </div>
  </div>
</section>

<style>
  .page-head {
    padding-block: clamp(3rem, 6vw, 5rem) 0;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    align-items: flex-start;
  }

  .two-col {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: clamp(1.75rem, 4vw, 3.5rem);
    align-items: start;
  }

  .detail {
    margin: 0;
    border-top: 1px solid var(--line);
  }

  .detail > div {
    padding-block: 1rem;
    border-bottom: 1px solid var(--line);
  }

  .detail dt {
    font-size: 0.95rem;
    font-weight: 500;
    color: var(--ink);
    margin-bottom: 0.3rem;
  }

  .detail dd {
    margin: 0;
    font-size: 0.92rem;
    color: var(--muted);
    max-width: 52ch;
  }

  .caveat {
    border: 1px solid var(--line);
    border-radius: var(--r-surface);
    background: var(--bg);
    padding: 1.8rem 2rem;
    max-width: 78ch;
  }

  .caveat h2 {
    font-size: clamp(1.35rem, 2.2vw, 1.7rem);
    margin-bottom: 0.9rem;
  }

  .caveat p {
    font-size: 0.97rem;
    color: var(--ink-2);
  }

  @media (max-width: 900px) {
    .two-col {
      grid-template-columns: 1fr;
    }
  }
</style>
