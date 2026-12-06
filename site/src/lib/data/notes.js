/**
 * Long-form notes.
 *
 * These carry the full text of the group's writing from the previous site, which published them as
 * posts under /notes/. The new site reduced them to one-line summaries on /news/ and /research/;
 * the originals are kept here in full and each note has its own page.
 *
 * `body` is authored HTML rendered with {@html}. Nothing here comes from user input.
 */

/**
 * A link to another page of this site. Note bodies are rendered only on /notes/<slug>/, two levels
 * below the site root, so the link is relative to that depth. A root-absolute href such as /access/
 * would leave the site when it is served under a subpath, as it is on GitHub Pages (/TravBhv/).
 *
 * @param {import('$app/types').Path} page the page, written without the leading slash
 * @param {string} text
 */
const link = (page, text) => `<a href="../../${page}">${text}</a>`;

export const notes = [
  {
    slug: 'primal-and-dual-walk-access',
    title: 'Primal and dual walk access',
    date: '2026-09-12',
    display: '12 September 2026',
    summary:
      'The default view of the walk-access map answers a dual question: how many minutes is the walk to the nearest urban-rail station? That is the cost of reaching one opportunity.',
    body: `
<p>The default view of the walk-access map answers a dual question: <strong>how many minutes is the walk to the nearest urban-rail station?</strong> That is the cost of reaching one opportunity.</p>
<p>Cui and Levinson (2020) distinguish this from <strong>primal</strong> access, which fixes the cost and counts the opportunities. On this map the cost is a 15-minute walk at 4.0 km/h, and the opportunities are urban-rail stations. The layer &ldquo;Number of stations in 15 minutes&rdquo; colors each cell by how many stations are within that walk: 0, 1, 2, 3, or 4 and more. The two views complement each other. A place 6 minutes from one station and a place 6 minutes from four stations look the same on the default map. The primal layer tells them apart.</p>
<p>Interchanges such as Siam, Tao Poon and Lak Si score higher on the primal layer because more than one station is within walking distance. A suburb on a single line can look fine on the dual view, because its nearest station is close, and thin on the primal view, because that is its only station. Red means the same on both layers: no urban-rail station is within a 15-minute walk.</p>
<p>Both layers measure the walk to rail. They do not measure access to jobs in the sense of Hansen, and they are separate from the ${link('notes/access-compared-with-ptai/', 'Public Transport Accessibility Index')}, which uses demand-weighted generalized cost across 88 subdistricts. The speed options apply only to the dual layer. The primal layer is calculated once, at 4.0 km/h, from the 15-minute walking area of each station.</p>
<p class="cite">Cui, M., and Levinson, D. (2020). Primal and Dual Access. <em>Geographical Analysis</em> 52(3), 452-474. <a href="https://doi.org/10.1111/gean.12220">doi:10.1111/gean.12220</a>. ${link('access/', 'Open the walk-access map')}.</p>
`
  },
  {
    slug: 'access-compared-with-ptai',
    title: 'Access compared with PTAI',
    date: '2026-09-08',
    display: '8 September 2026',
    summary:
      'The group has two access measures that are easy to confuse. They answer different questions on different networks, and only one of them can be published as a map on this site.',
    body: `
<p>The group has two access measures that are easy to confuse. They answer different questions on different networks, and only one of them can be published as a map on this site.</p>
<div class="table-scroll" role="region" aria-label="Walk access compared with PTAI" tabindex="0">
<table class="data-table">
  <thead>
    <tr><th scope="col"></th><th scope="col">Walk-access map</th><th scope="col">PTAI</th></tr>
  </thead>
  <tbody>
    <tr><th scope="row">Question</th><td>How far is the walk to urban rail?</td><td>Why is generalized travel cost high?</td></tr>
    <tr><th scope="row">Geography</th><td>50 Bangkok districts, plus neighboring districts that contain a selected station</td><td>88 inner-Bangkok subdistricts (khwaeng)</td></tr>
    <tr><th scope="row">Network</th><td>OpenStreetMap walking network, from station exits</td><td>Transit routing from the group's paper (evening peak)</td></tr>
    <tr><th scope="row">Output</th><td>5, 10 and 15 minute isochrones at 4.0 km/h</td><td>Demand-weighted index (inverse of generalized cost)</td></tr>
    <tr><th scope="row">On this site</th><td>${link('access/', 'Walk-access map')} and ${link('data/', 'GeoJSON files')}</td><td>Related work only. Routing legs cannot be republished.</td></tr>
  </tbody>
</table>
</div>
<p>The walk-access map shows a park in red when OpenStreetMap has no footpath through it. PTAI can show a khwaeng as costly because the bus is slow, the fare is high or the wait is long, even when a station is close in a straight line. Neither measure is enough on its own to call a place inaccessible.</p>
<p>Use the walk-access map for questions about the walk to the station. Use PTAI, available on request with your name and intended use, for questions about generalized cost across modes. The method behind the map is in ${link('notes/walk-access-to-urban-rail/', 'Walk access to urban rail')}.</p>
`
  },
  {
    slug: 'walk-access-to-urban-rail',
    title: 'Walk access to urban rail',
    date: '2026-09-08',
    display: '8 September 2026',
    summary:
      'The walk-access map answers one question: how far is the walk to the nearest urban-rail station exit in Bangkok, along the street network, at a typical walking speed?',
    body: `
<p>The group's walk-access map answers one question: how far is the walk to the nearest urban-rail station exit in Bangkok, along the street network, at a typical walking speed?</p>
<p>Distances are measured along streets and paths, and the speed is lower than the 5 km/h that property listings usually assume. The default is <strong>4.0 km/h</strong> (67 m/min), a pace that is plausible in the heat. Slow (3.6 km/h) and brisk (4.5 km/h) layers are calculated in advance; the map does not compute routes live. At 4.0 km/h, 5 minutes is 333 m along the network, 10 minutes is 667 m and 15 minutes is 1 km.</p>
<p>Walks start at station exits mapped in OpenStreetMap (<code>railway=subway_entrance</code> and entrance nodes). Where a station has no mapped exit, the walk starts at the station point, which makes some stations look worse than they are. The walking areas (isochrones) are merged for each station, then across the city. White is under 5 minutes, gold is 5 to 10, orange is 10 to 15 and red is beyond 15. Parks, rivers and expressway boxes stay red where OpenStreetMap has no walkable path.</p>
<p>The default layer covers the urban rail lines in service: BTS Sukhumvit, Silom and Gold; MRT Blue, Purple, Yellow and Pink; Airport Rail Link; SRT Dark Red and Light Red. A switch adds Chao Phraya and canal boat piers. Long-distance SRT trains and the unopened Orange line are left out.</p>
<p>The study area is all 50 Bangkok districts, plus the districts in Nonthaburi, Samut Prakan and Pathum Thani that contain a selected station. The GeoJSON files and a 16:9 poster are on the ${link('data/', 'Data')} page. Cite TBRG and the OpenStreetMap contributors.</p>
<p>The map covers only the walk to rail. The Public Transport Accessibility Index (PTAI) is a separate measure: a demand-weighted generalized-cost index for 88 inner-Bangkok subdistricts. ${link('notes/access-compared-with-ptai/', 'Access compared with PTAI')} sets the two side by side. ${link('access/', 'Open the walk-access map')}.</p>
`
  },
  {
    slug: 'highway-safety-collaboration',
    title: 'Highway safety collaboration with HTOC and KMITL',
    date: '2024-05-05',
    display: '5 May 2024',
    summary:
      'We worked with HTOC and KMITL to improve highway safety in Thailand.',
    body: `
<p>We worked with HTOC and KMITL to improve highway safety in Thailand.</p>
`
  },
  {
    slug: 'the-group-is-underway',
    title: 'The group is underway',
    date: '2023-10-01',
    display: '1 October 2023',
    summary: 'The group has officially started.',
    body: `
<p>The group has officially started.</p>
<p>The Travel Behavior Research Group is based in the Department of Civil Engineering at Chulalongkorn University. This post marks the launch of the group's website.</p>
`
  }
];

/** @param {string} slug */
export const noteBySlug = (slug) => notes.find((n) => n.slug === slug);
