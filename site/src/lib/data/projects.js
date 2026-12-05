export const featured = /** @satisfies {{ title: string, summary: string, link: { label: string, href: import('$app/types').Path }, image: import('$app/types').AssetPath | null, imageAlt?: string }[]} */ ([
  {
    title: 'Walk access to urban rail',
    summary:
      'Network isochrones from station exits on the OpenStreetMap walk graph: 5, 10 and 15 minutes at a typical 4.0 km/h, with river and canal boat piers as an extra layer.',
    link: { label: 'Open the map data', href: 'data/' },
    image: 'media/walk-access-16x9.jpg',
    imageAlt:
      'Map of Bangkok walk access to urban rail at a typical 4.0 km/h: white under 5 minutes, gold 5 to 10, orange 10 to 15, red beyond 15.'
  },
  {
    title: 'Public Transport Accessibility Index (PTAI)',
    summary:
      'A related lab project measuring demand-weighted generalized travel cost across 88 inner-Bangkok subdistricts.',
    link: { label: 'Enquire about PTAI', href: 'contact/' },
    image: null
  }
]);

export const currentProjects = [
  {
    name: 'Chenwit Chanthimakorn',
    title:
      'Estimation of Economic Commodity Supply Chain in Thailand Using Global Positioning System Data'
  },
  {
    name: 'Inthanon Chatchaipolrat',
    title:
      'Development of Temporal Travel Demand Model in Nakhon Ratchasima Municipality Using Machine Learning'
  },
  {
    name: 'Jirasin Chaiyo',
    title: 'Integrated Mobile Data Analytics for Multimodal OD Matrix Estimation in Thailand'
  },
  {
    name: 'Myat Mon Win',
    title: 'TOD-Based Typology of MRT Blue Line Station Areas in Bangkok'
  },
  {
    name: 'Nanda Kyaw Win',
    title:
      'An exposure-consequence assessment of public transport network vulnerability under pluvial flooding in the Bangkok Metropolitan Region'
  },
  {
    name: 'Punnawit Numsangwanich',
    title:
      'Evaluating the Role of Built Environment and Pedestrian Path Quality in Public Transit Access'
  },
  {
    name: 'Tinnaphop Wongwattaporn',
    title:
      'Non-Survey Based Disaggregation of Transportation Sectors for Multi-Regional Economic Analysis'
  },
  {
    name: 'Yossawat Raksayos',
    title:
      'Spatiotemporal Service Quality Assessment of Category 1 Public Buses in Bangkok Using Historical GPS Trajectory Data'
  }
];
