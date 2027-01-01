/*
 * Content for /projects/holiday-highway-traffic/, taken from the PBC2 senior
 * project deck (18 May 2025). Slide numbers are noted where a figure comes from.
 * Only published summaries live here; detector-level records stay off the build.
 *
 * MOCK: every figure below is a stand-in read off the slides, kept until the
 * project team supplies the real data files. Set `mock` to false once they do.
 *
 * The typedefs below describe each export. Import one in a component with
 * import('#lib/data/holiday-traffic.js').Forecast and so on.
 */

export const mock = true;

export const brief = [
  'Bangkok and its metropolitan region are the center of Thailand’s economy. Over long holidays many residents travel home to the provinces, and the highways fill in both directions: over Songkran alone, about 6.84 million vehicles travel in and out of Bangkok on 11 major highways.',
  'The project builds a database of traffic counts from Department of Highways detectors, then forecasts daily inbound and outbound volume on the main highways, especially over long holidays such as New Year and Songkran, so traffic can be managed before the rush.'
];

/** @typedef {{ no: string, name: string }} Route  a study highway: its route number and DOH name */

/* Highways in the study, with the names used by the Department of Highways (slide 11). */
/** @type {Route[]} */
export const routes = [
  { no: '1', name: 'Phahonyothin' },
  { no: '4', name: 'Phetkasem' },
  { no: '32', name: 'Asian Highway' },
  { no: '34', name: 'Bang Na-Trat' },
  { no: '35', name: 'Rama II' },
  { no: '304', name: 'Min Buri-Kabin Buri' },
  { no: '305', name: 'Rangsit-Nakhon Nayok' },
  { no: '340', name: 'Bang Bua Thong-Chai Nat' },
  { no: '347', name: 'Ayutthaya bypass' },
  { no: 'M7', name: 'Bangkok-Chon Buri-Pattaya-Map Ta Phut motorway' }
];

/*
 * One colour per study highway, for map pins and route lines. Pins print the route
 * number in white on its colour, so every route with a station keeps at least
 * 4.5:1 against white (WCAG AA for small text).
 */
/** @type {Record<string, string>} colour by route number, so a route read from GeoJSON can index it */
export const routeColors = {
  '1': '#8e44ad',
  '4': '#05866f',
  '32': '#c0392b',
  '34': '#b75f01',
  '35': '#c95003',
  '304': '#977003',
  '305': '#247cb5',
  '340': '#048846',
  '347': '#ad1457',
  M7: '#7f8c8d'
};

/** @typedef {{ id: string, lat: number, lon: number, online: number, route: string }} Station  a reference PER station; online is its online rate in percent */

/* Reference PER station per route, with its online rate (slide 26). Motorway 7 has none listed. */
/** @type {Station[]} */
export const stations = [
  { id: 'PER-5-001', lat: 14.2125, lon: 100.68, online: 91.14, route: '1' },
  { id: 'PER-7-035', lat: 13.80554, lon: 100.15847, online: 85.19, route: '4' },
  { id: 'PER-13-026', lat: 14.43257, lon: 100.54961, online: 92.69, route: '32' },
  { id: 'PER-3-009', lat: 13.6612, lon: 100.6617, online: 96.25, route: '34' },
  { id: 'PER-10-022', lat: 13.57565, lon: 100.2988, online: 85.68, route: '35' },
  { id: 'PER-9-027', lat: 13.81167, lon: 100.78716, online: 96.24, route: '304' },
  { id: 'PER-3-013', lat: 14.0879, lon: 100.9253, online: 99.96, route: '305' },
  { id: 'PER-4-021', lat: 13.9643, lon: 100.4002, online: 100, route: '340' },
  { id: 'PER-4-023', lat: 14.1844, lon: 100.5567, online: 97.27, route: '347' }
];

/** @typedef {{ min: number, label: string, color: string }} OnlineBand  a station online rate band; min is its lower bound in percent */
/** @typedef {{ label: string, color: string }} RoadClass  a DOH road class with its map colour */
/** @typedef {{ label: string, color: string }} VolumeBand  a road volume band with its map colour */

/* Bands used on the map for station online rate and for road volume (slide 29). */
/** @type {OnlineBand[]} */
export const onlineBands = [
  { min: 80, label: '80% or more', color: '#22a55b' },
  { min: 50, label: '50 to 79%', color: '#8cc63f' },
  { min: 25, label: '25 to 49%', color: '#e6b422' },
  { min: 10, label: '10 to 24%', color: '#ee7d2b' },
  { min: 0, label: 'Under 10%', color: '#e0443e' }
];

/* DOH road classes by route number; `cls` in road-sections.geojson indexes this list from 1. */
/** @type {RoadClass[]} */
export const roadClasses = [
  { label: 'National (1 to 99)', color: '#e0443e' },
  { label: 'Primary (100 to 999)', color: '#ee7d2b' },
  { label: 'Secondary (1000 to 3999)', color: '#e6b422' },
  { label: 'Local (4000 and above)', color: '#5a9a3c' }
];

/* Years with station online rates in per-stations.geojson. */
/** @type {number[]} */
export const sectionYears = [2021, 2022, 2023, 2024, 2025];

/** @type {VolumeBand[]} */
export const volumeBands = [
  { label: 'Under 5,000', color: '#6f9cf0' },
  { label: '5,000 to 20,000', color: '#2fc496' },
  { label: '20,000 to 60,000', color: '#e6c229' },
  { label: '60,000 to 120,000', color: '#ee7d2b' },
  { label: 'Over 120,000', color: '#e0443e' }
];

/*
 * Songkran, inbound, Route 1 Pratu Nam Phra In–Nong Khae, km 60+650 (slide 44).
 * Seven high-risk days per year, Buddhist Era converted to CE.
 */
/** @typedef {{ year: number, values: number[] }} YearSeries  one year's daily values, one per entry in HolidaySeries.days */
/** @typedef {{ title: string, where: string, unit: string, days: string[], series: YearSeries[] }} HolidaySeries  daily counts over a festival, one series per year */

/** @type {HolidaySeries} */
export const songkranRoute1 = {
  title: 'Route 1 inbound over Songkran',
  where: 'Pratu Nam Phra In to Nong Khae, km 60+650',
  unit: 'vehicles per day',
  days: ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7'],
  series: [
    { year: 2016, values: [49849, 56810, 43521, 52483, 80685, 109514, 123595] },
    { year: 2017, values: [59833, 57819, 42088, 55385, 88847, 125347, 117985] },
    { year: 2018, values: [42515, 42064, 36336, 52113, 84641, 117566, 114448] },
    { year: 2019, values: [53504, 49673, 40148, 54872, 88369, 113000, 118082] },
    { year: 2020, values: [39771, 33619, 27252, 33278, 33347, 34950, 36646] },
    { year: 2021, values: [58286, 58429, 41430, 42354, 67441, 97937, 94308] },
    { year: 2022, values: [49497, 47986, 43153, 51835, 78677, 97907, 117933] },
    { year: 2023, values: [46849, 40120, 40664, 56606, 87459, 118597, 109132] },
    { year: 2024, values: [51364, 51291, 39134, 52324, 83895, 105834, 106144] },
    { year: 2025, values: [52218, 37818, 34769, 46915, 83958, 98907, 90720] }
  ]
};

/** @typedef {{ label: string, value: string, note: string }} KeyFact  one figure in the key facts list */

/** @type {KeyFact[]} */
export const keyFacts = [
  { label: 'Highways', value: '10', note: 'Routes 1, 4, 32, 34, 35, 304, 305, 340, 347 and Motorway 7' },
  { label: 'PER stations', value: '331', note: 'Matched to 3,044 road sections' },
  { label: 'Holiday data', value: '2016 to 2025', note: 'Seven high-risk days, New Year and Songkran' },
  { label: '15-min data', value: '2021 to 2023', note: 'Continuous counts, averaged to days' },
  { label: 'Source', value: 'DOH', note: 'Microwave radar sensors, Bureau of Highway Safety' },
  { label: 'References', value: '3', note: 'Studies reviewed for the model choice' }
];

/**
 * @typedef {{ label: string, value?: number | string, note?: string, children?: AccuracyNode[] }} AccuracyNode
 *   a node in the accuracy tree; value is a percentage, or the measure's name at the root
 */

/* Model accuracy as a tree: model, then measure, then its breakdown (slides 39, 47–53). */
/** @type {AccuracyNode} */
export const accuracyTree = {
  label: 'Model accuracy',
  value: 'MAPE',
  children: [
    {
      label: 'Transformer',
      note: 'Test 2023',
      children: [
        {
          label: 'MAPE',
          value: 8.31,
          children: [
            { label: 'Songkran', value: 8.45 },
            { label: 'New Year', value: 8.16 }
          ]
        },
        {
          label: 'Peak MAPE',
          value: 15.31,
          children: [
            { label: 'Songkran', value: 17.25 },
            { label: 'New Year', value: 13.37 }
          ]
        }
      ]
    },
    {
      label: 'Random Forest',
      note: 'Test 2025',
      children: [
        { label: 'Network total', value: 5.28 },
        { label: 'By route', value: 13.21, children: [{ label: 'Without Route 340', value: 10.88 }] },
        { label: 'Daily', value: 24.28, children: [{ label: 'Without Route 340', value: 22.14 }] }
      ]
    },
    {
      label: 'Random Forest',
      note: 'Test 2023',
      children: [
        { label: 'Network total', value: 3.76 },
        { label: 'Daily', value: 17.89 }
      ]
    }
  ]
};

/*
 * Actual against predicted, as published in the deck. The two models report on
 * different scales: the Transformer works on the daily mean of 15-minute counts
 * at one detector, the Random Forest on daily vehicles for the route. A combined
 * view is only drawn where both cover the same festival, route and direction.
 */
/** @typedef {'transformer' | 'randomForest'} ModelKey  a key of modelNames */
/** @typedef {'songkran' | 'newYear'} FestivalKey  a key of festivalNames */
/** @typedef {'inbound' | 'outbound'} Direction  travel direction relative to Bangkok */
/**
 * @typedef {{
 *   model: ModelKey,
 *   festival: FestivalKey,
 *   year: number,
 *   route: string,
 *   direction: Direction,
 *   unit: string,
 *   labels: string[],
 *   actual: number[],
 *   predicted: number[],
 *   baseline?: number[],
 *   source: string
 * }} Forecast
 *   one published forecast; actual, predicted and baseline hold one value per label
 */

/** @type {Forecast[]} */
export const forecasts = [
  {
    model: 'transformer',
    festival: 'songkran',
    year: 2023,
    route: '1',
    direction: 'inbound',
    unit: 'mean vehicles per 15 min',
    labels: ['10 Apr', '11 Apr', '12 Apr', '13 Apr', '14 Apr', '15 Apr', '16 Apr', '17 Apr'],
    actual: [577.4, 541.4, 455.6, 458.2, 446.1, 630.6, 1410.9, 1967.8],
    predicted: [507.8, 582.7, 501.0, 500.7, 571.6, 634.7, 1074.2, 2064.3],
    baseline: [561.8, 610.4, 517.7, 499.4, 510.6, 471.0, 751.6, 1234.0],
    source: 'Slide 35, PER-5-001'
  },
  {
    model: 'transformer',
    festival: 'songkran',
    year: 2023,
    route: '1',
    direction: 'outbound',
    unit: 'mean vehicles per 15 min',
    labels: ['10 Apr', '11 Apr', '12 Apr', '13 Apr', '14 Apr', '15 Apr', '16 Apr', '17 Apr'],
    actual: [1082.6, 995.8, 1251.2, 1360.2, 793.6, 392.4, 287.2, 271.3],
    predicted: [1150.9, 1006.1, 1074.4, 1296.9, 949.3, 340.6, 212.5, 221.4],
    baseline: [1018.2, 872.1, 988.9, 1180.3, 1133.7, 560.6, 410.2, 387.5],
    source: 'Slide 35, PER-5-001'
  },
  {
    model: 'randomForest',
    festival: 'newYear',
    year: 2025,
    route: '1',
    direction: 'outbound',
    unit: 'vehicles per day',
    labels: ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7'],
    actual: [117051, 128804, 101465, 86521, 55852, 43545, 46195],
    predicted: [68540, 99185, 82836, 68916, 63405, 73666, 72023],
    source: 'Slide 46, 2025 model'
  }
];

/*
 * Display names by key. Typed as string records so a key held in a component's
 * string state, such as a select's value, can index them.
 */
/** @type {Record<string, string>} */
export const modelNames = { transformer: 'Transformer', randomForest: 'Random Forest' };
/** @type {Record<string, string>} */
export const festivalNames = { songkran: 'Songkran', newYear: 'New Year' };

/*
 * Random Forest results for the 2025 test year, over the seven high-risk days of each festival.
 * The page works out its three headline errors from these, so they cannot drift apart.
 */
/** @typedef {{ label: string, actual: number, predicted: number }} NetworkTotal  vehicles on the study highways over seven days */

/** Slide 47. @type {NetworkTotal[]} */
export const networkTotals = [
  { label: 'New Year, inbound', actual: 3279977, predicted: 3703362 },
  { label: 'New Year, outbound', actual: 3517670, predicted: 3585929 },
  { label: 'Songkran, inbound', actual: 3380229, predicted: 3547786 },
  { label: 'Songkran, outbound', actual: 3457533, predicted: 3502911 }
];

/** MAPE of the seven-day total by route number, slide 48. @type {Record<string, number>} */
export const routeErrors = {
  '1': 12.19, '4': 10.39, '32': 3.48, '34': 6.96, '35': 22.68,
  '304': 4.45, '305': 9.53, '340': 34.24, '347': 24.5, M7: 3.68
};

/** @typedef {{ label: string, routes: Record<string, number[]> }} ErrorPanel  daily error in percent, Day 1 to Day 7, by route */

/** Slide 50. @type {ErrorPanel[]} */
export const dailyErrors = [
  {
    label: 'New Year, inbound',
    routes: {
      'M7': [15.5, 22.2, 20.2, 8.4, 15.1, 7.8, 9.9],
      '4': [1.2, 0.3, 1.5, 13.4, 28.2, 4.6, 15.6],
      '35': [49.4, 32.9, 43.2, 98.8, 85.9, 58.5, 40.6],
      '347': [128.6, 63.8, 60.6, 64, 73.3, 1.5, 18.5],
      '340': [78.6, 52, 33, 57.6, 57.2, 6.7, 22.8],
      '34': [15.8, 5.4, 11.4, 17.3, 30.8, 22.2, 22.4],
      '32': [19.1, 3.1, 7.2, 8.1, 9.6, 0.7, 9.5],
      '305': [44.4, 12.5, 3.1, 19.3, 29.4, 20.4, 2.4],
      '304': [24, 13.3, 9, 2.8, 12.6, 6.3, 4.9],
      '1': [58.7, 43.5, 39.4, 47.4, 39.5, 2.6, 14.6]
    }
  },
  {
    label: 'New Year, outbound',
    routes: {
      'M7': [8.6, 7.7, 0.7, 1.3, 5.4, 16.1, 2.8],
      '4': [19.9, 3.6, 7.6, 0.4, 7.8, 23.8, 25],
      '35': [10.5, 7.2, 10.3, 9.8, 21.5, 44.7, 51.8],
      '347': [32.5, 13.5, 3.9, 16.4, 41.1, 94.5, 123.1],
      '340': [7.8, 1.3, 14.4, 15, 25.6, 85.3, 106.1],
      '34': [25.6, 4.3, 10.5, 6, 14.5, 25.3, 17.1],
      '32': [39.4, 15.4, 9.4, 8.9, 2.4, 29.1, 38.2],
      '305': [16.2, 18.9, 6.7, 6.7, 0.8, 40.1, 43.8],
      '304': [26.3, 10.9, 1.4, 2.9, 3.7, 12.8, 10.8],
      '1': [41.4, 23, 18.4, 20.3, 13.5, 69.2, 55.9]
    }
  },
  {
    label: 'Songkran, inbound',
    routes: {
      'M7': [7.6, 17.2, 13.9, 3.3, 7, 14.3, 11.7],
      '4': [11.2, 7.5, 16.6, 18, 22.8, 12.2, 7.5],
      '35': [28.9, 25.7, 12.6, 22, 13.5, 5.2, 10.9],
      '347': [83, 87.4, 47, 28.3, 1.5, 2.7, 19.4],
      '340': [73.6, 68.7, 32.4, 31, 15.1, 14, 40.1],
      '34': [13.2, 2, 5, 27, 22.9, 20.2, 4.3],
      '32': [13.4, 14.6, 8.5, 4.7, 7.2, 11.4, 5.2],
      '305': [38.4, 39.6, 7.4, 2.7, 2.4, 4.8, 28.8],
      '304': [20.1, 11.4, 13.3, 9.8, 0.1, 2.8, 1.8],
      '1': [46.5, 78.5, 68.7, 45.2, 10.5, 19.7, 12.9]
    }
  },
  {
    label: 'Songkran, outbound',
    routes: {
      'M7': [9.9, 4.5, 8.3, 14.1, 6.3, 3.3, 3.2],
      '4': [17.9, 30.2, 33.9, 14, 5.4, 1, 2.7],
      '35': [19.1, 1.6, 14.8, 10.5, 10.4, 11.2, 1.1],
      '347': [5.7, 24.2, 12.8, 25.3, 67.5, 104.4, 78.2],
      '340': [32.7, 2.9, 1.4, 46.4, 88.8, 108.7, 99.1],
      '34': [13.6, 4.9, 4.9, 21.8, 26, 15.8, 2.2],
      '32': [18.3, 22.9, 23.6, 25.1, 40.8, 49.8, 31.6],
      '305': [14.9, 7.7, 10, 13.7, 34.5, 47, 47.7],
      '304': [14.9, 13, 14.9, 17.5, 12.3, 10.4, 1.9],
      '1': [25, 34, 25.2, 61.3, 98, 81, 50.5]
    }
  }
];

/** @typedef {{ term: string, detail: string }} MethodItem  one term and its explanation in howItIsBuilt */

/** @type {MethodItem[]} */
export const howItIsBuilt = [
  {
    term: 'Source',
    detail:
      'Department of Highways, Bureau of Highway Safety. Microwave radar sensors count every vehicle that passes, by detector zone and by direction, inbound or outbound.'
  },
  {
    term: 'Records',
    detail:
      'One row every 15 minutes per detector, timestamps snapped to :00, :15, :30 and :45. Each row holds total volume and a split by vehicle class.'
  },
  {
    term: 'Database',
    detail:
      '331 PER stations matched to 3,044 DOH road sections by route and control section, with each station’s coordinates. Monthly socio-economic data is joined on: tourists, CPI, import and export indices, consumer confidence and GDP growth.'
  },
  {
    term: 'Quality',
    detail:
      'Each station’s online rate is the share of hours it reported, by year and direction, banded at 80, 50, 25 and 10%. One station with a high online rate stands for each route.'
  },
  {
    term: 'Holiday window',
    detail:
      'The seven high-risk days of New Year and Songkran, inbound and outbound, 2016 to 2025. The Transformer also uses continuous 15-minute data for 2021 to 2023, averaged to days.'
  },
  {
    term: 'Transformer',
    detail:
      'The time series is the main input, and economic variables support it. It predicts the ratio of a day to its 7-day rolling mean, then multiplies by the previous day’s volume. Data is split by date into train, validation and test; the Songkran test runs March to June 2023, the New Year test November 2022 to January 2023.'
  },
  {
    term: 'Random Forest',
    detail:
      'Three stages: forecast each route’s 7-day total from economic and road variables, split it into daily shares from calendar and holiday variables, then sum to a network total. It is trained on 2016 to 2022 and tested on 2023, then trained on 2016 to 2024 and tested on 2025.'
  },
  {
    term: 'Evaluation',
    detail:
      'Mean absolute percentage error (MAPE). Peak MAPE scores only the busiest days. The Random Forest is reported at three levels: network total, by route and by day.'
  },
  {
    term: 'Limits',
    detail:
      'Route 340’s error stays high, likely from long roadworks and police diversions to other roads. The two models use different data, routes and error measures, so comparing them is only indicative. Forecasts cover holiday peaks, not ordinary days.'
  }
];

/** @typedef {{ title: string, detail: string }} LineOfWork  one strand of the project's work */

/** @type {LineOfWork[]} */
export const linesOfWork = [
  {
    title: 'Traffic volume database',
    detail: 'Clean and join DOH detector records, station online rates, road sections and socio-economic data.'
  },
  {
    title: 'Raw data visualization',
    detail: 'An interactive map of PER stations, road sections and traffic volume.'
  },
  {
    title: 'Holiday traffic forecasting',
    detail: 'Transformer and Random Forest models for the seven-day festival peaks.'
  },
  {
    title: 'Model evaluation',
    detail: 'MAPE and peak MAPE by route and festival, including the Route 340 anomaly.'
  },
  {
    title: 'Model data visualization',
    detail: 'Forecasts presented to support traffic management before long holidays.'
  }
];

/** @typedef {{ cite: string, note: string }} Study  a reviewed study and what it found */
/** @typedef {{ studies: Study[], data: string[] }} References  studies reviewed and data sources used */

/** @type {References} */
export const references = {
  studies: [
    {
      cite: 'Prasanna et al. (2025). Traffic-Flow Predictor: Predicting Traffic Volume and Patterns.',
      note: 'Compares five models on historical volume plus weather and holiday variables; Random Forest regression performs best.'
    },
    {
      cite: 'Williams, B. M., & Hoel, L. A. (2003). Modeling and Forecasting Vehicular Traffic Flow as a Seasonal ARIMA Process: Theoretical Basis and Empirical Results.',
      note: 'Seasonal ARIMA on the M25 in the UK and I-75 in the USA.'
    },
    {
      cite: 'Wang et al. (2019). Measurement and Prediction of Regional Traffic Volume in Holidays.',
      note: 'Holiday traffic in China; an exponential-growth model with a holiday component predicts best.'
    }
  ],
  data: [
    'Department of Highways, Bureau of Highway Safety: traffic counts from microwave radar sensors.',
    'Ministry of Transport: Songkran 2025 travel and traffic summary, 11 to 17 April 2025.',
    'Department of Disaster Prevention and Mitigation: Songkran 2025 road-accident statistics.',
    'National Statistical Office: Population Migration Survey 2023.'
  ]
};
