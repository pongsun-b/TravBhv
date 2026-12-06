<script>
  import { resolve } from '$app/paths';
  import ModeChoiceSimulator from '#lib/components/ModeChoiceSimulator.svelte';
  import PageHead from '#lib/components/PageHead.svelte';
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

<PageHead
  title="Mode-choice Simulator"
  lede="A small model of how one traveler might choose between five ways to make a trip (their mode choice). Change the conditions and see how the trade-offs between time, money, access and comfort shift."
/>

<section class="section">
  <div class="wrap">
    <ModeChoiceSimulator />
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="split">
      <div>
        <SectionHead title="What each control does" level={3} />
        <dl class="defs defs--stack">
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
        <dl class="defs defs--stack">
          {#each modes as mode (mode.name)}
            <div>
              <dt>{mode.name}</dt>
              <dd>{mode.rule}</dd>
            </div>
          {/each}
        </dl>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="prose">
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
