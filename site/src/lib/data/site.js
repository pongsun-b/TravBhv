/** @typedef {import('$app/types').Path} Path  a page of this site, written without the leading slash */
/** @typedef {{ label: string, href: Path }} Link */
/** @typedef {{ id: string, label: string, href: Path }} NavLink */
/** @typedef {{ id: string, label: string, items: Link[] }} NavGroup */

export const site = {
  name: 'TBRG',
  fullName: 'Travel Behavior Research Group',
  tagline: 'How a city moves, one decision at a time.',
  description:
    'TBRG is the Travel Behavior Research Group. We study how people move through Bangkok and what those choices mean for transport systems, planning, and policy.',
  affiliation: {
    dept: 'Department of Civil Engineering',
    university: 'Chulalongkorn University',
    deptUrl: 'https://civil.eng.chula.ac.th/web/',
    universityUrl: 'https://www.chula.ac.th/'
  },
  contact: {
    email: 'Pongsun.B@chula.ac.th',
    phone: '0-2218-7857',
    address: ['254 Phayathai Rd', 'Pathumwan, Bangkok 10330', 'Thailand', 'CE Building, Room 527'],
    mapUrl: 'https://maps.app.goo.gl/Z5wdK469MZw9jFod9',
    scholar: 'https://scholar.google.com/citations?hl=en&user=oLV6IeQAAAAJ'
  },
  /* The menu: Home and Data are plain links; About, Tools and Notes open a group. Words and order as the
     owner set them on 3 December 2026. Header.svelte renders it, and nav.js marks the current page. */
  nav: /** @satisfies {(NavLink | NavGroup)[]} */ ([
    { id: 'home', label: 'Home', href: '/' },
    {
      id: 'about',
      label: 'About',
      items: [
        { label: 'Our Group', href: 'about/' },
        { label: 'Research', href: 'research/' },
        { label: 'Projects', href: 'projects/' },
        { label: 'Publications', href: 'publications/' },
        { label: 'People', href: 'people/' }
      ]
    },
    { id: 'data', label: 'Data', href: 'data/' },
    {
      id: 'tools',
      label: 'Tools',
      items: [
        { label: 'Walk-access Map', href: 'access/' },
        { label: 'Mode-choice Simulator', href: 'simulator/' }
      ]
    },
    {
      id: 'notes',
      label: 'Notes',
      items: [
        { label: 'Articles', href: 'notes/' },
        { label: 'News', href: 'news/' }
      ]
    }
  ]),
  cta: /** @satisfies {Link} */ ({ label: 'Contact Us', href: 'contact/' }),
  /* Links in the footer under the three columns. The footer shows the row only when it is not empty. */
  footerNav: /** @type {Link[]} */ ([])
};

export const labWork = /** @satisfies {{ id: string, title: string, summary: string, href?: Path }[]} */ ([
  {
    id: 'transportation-engineering',
    title: 'Transportation engineering',
    summary:
      'Safe, efficient movement of people and goods, and the systems that carry that movement.'
  },
  {
    id: 'travel-behavior',
    title: 'Travel behavior surveys and analysis',
    summary: 'Mode, time, purpose, and the preferences behind those choices.'
  },
  {
    id: 'transportation-planning',
    title: 'Transportation planning',
    summary: 'What the network needs next, from current use to future demand.'
  },
  {
    id: 'first-mile-access',
    title: 'First-mile walk access',
    summary:
      'Network isochrones from station exits on the OpenStreetMap walk graph: 5, 10 and 15 minutes at a typical 4.0 km/h, with river and canal boat piers as an extra layer.',
    href: 'access/'
  }
]);
