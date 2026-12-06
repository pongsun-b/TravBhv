import { notes } from './notes.js';

export const news = /** @type {{ date: string, display: string, title: string, href?: import('$app/types').Path }[]} */ ([
  {
    date: '2026-09-08',
    display: '8 September 2026',
    title: 'We published the walk-access map, which shows the areas within a 5, 10 and 15 minute walk of urban-rail station exits at a typical 4.0 km/h.',
    href: 'access/'
  },
  {
    date: '2024-05-05',
    display: '5 May 2024',
    title: 'We worked with HTOC and KMITL to improve highway safety in Thailand.',
    href: 'notes/highway-safety-collaboration/'
  },
  {
    date: '2023-10-01',
    display: '1 October 2023',
    title: 'The group has officially started.',
    href: 'notes/the-group-is-underway/'
  }
]);

/**
 * The Notes feed shown on /news/ and /research/. The full text lives in notes.js; these are the
 * one-line summaries that point at it, so both views share a single source of truth.
 */
export const researchNotes = notes.map(({ slug, title, date, display, summary }) => ({
  slug,
  title,
  date,
  display,
  summary
}));
