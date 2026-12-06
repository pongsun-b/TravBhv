export const researchIntro = {
  kicker: 'How movement becomes evidence',
  lede: 'The group is part of the Transportation Engineering division of the Department of Civil Engineering at Chulalongkorn University. We survey and model how people travel, and engineers and planners use the results.'
};

export const facultyInterests = [
  'Logistics and supply-chain management',
  'Sustainable urban development',
  'Transportation economics and policy',
  'Multi-regional input-output analysis',
  'Spatial computable general equilibrium modelling'
];

export const ptaNote =
  'A related project of the group, the Public Transport Accessibility Index (PTAI), measures demand-weighted generalized travel cost across 88 inner-Bangkok subdistricts. The walk-access map covers only the walk to rail and is calculated separately.';

// How the walk-access layers are constructed. Kept as structured data so the
// same explanation can render on the Research page and the Data page.
export const walkAccessMethod = [
  {
    term: 'Starting points',
    detail:
      'Walks start at station exits (subway entrances in OpenStreetMap). Where no exit is mapped, the walk starts at the station point.'
  },
  {
    term: 'Walking network',
    detail:
      'Walks follow the OpenStreetMap walking network. The default speed is 4.0 km/h (67 m/min), a typical walk in Bangkok heat; property listings usually assume 5 km/h. A slow 3.6 km/h and a brisk 4.5 km/h are calculated in advance. At 4.0 km/h, 5 minutes is 333 m along the network, 10 minutes is 667 m and 15 minutes is 1 km.'
  },
  {
    term: 'Combining the areas',
    detail:
      'Each exit gets its own walking area (isochrone). The areas are merged for each station, then across all stations. White is under 5 minutes, gold is 5 to 10, orange is 10 to 15, and red is the study area beyond 15.'
  },
  {
    term: 'Primal and dual',
    detail:
      'These terms come from Cui and Levinson (2020). Primal access counts the opportunities within a cost limit. Dual access is the cost of reaching a given number of opportunities. The default map shows dual access to one station: the minutes to the nearest one. "Stations in 15 min" shows primal access: how many urban-rail stations are within a 15-minute walk at 4.0 km/h. Here the opportunities are rail stations. The speed setting does not change that layer.'
  },
  {
    term: 'Study area',
    detail:
      'All 50 Bangkok districts, plus districts in Nonthaburi, Samut Prakan, and Pathum Thani that contain a selected station.'
  },
  {
    term: 'Lines',
    detail:
      'The default is urban rail: BTS Sukhumvit, Silom, and Gold; MRT Blue, Purple, Yellow, and Pink; Airport Rail Link; SRT Dark Red and Light Red. A switch adds Chao Phraya and canal boat piers. Conventional SRT trains and the unopened Orange line are left out.'
  },
  {
    term: 'Limits',
    detail:
      'Parks, rivers, and expressway boxes stay red where OpenStreetMap has no walkable paths. Exits missing from OpenStreetMap make some stations look worse than they are. The speed options are layers calculated in advance; the map does not compute routes live.'
  }
];
