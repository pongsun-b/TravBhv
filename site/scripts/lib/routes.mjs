/**
 * The site address and the list of routes that every check script visits.
 *
 * The address comes from the first command-line argument, then SITE_URL, then the local server that
 * `npm run serve` starts. URLs are built as BASE + route, so a base-path deploy can be tested too:
 *
 *   node scripts/verify.mjs https://<user>.github.io/TravBhv
 */
export const BASE = (process.argv[2] || process.env.SITE_URL || 'http://localhost:4180').replace(/\/$/, '');

/** Every published page. Add a route here when a page is added, and every check picks it up. */
export const ROUTES = [
  '/',
  '/about/',
  '/research/',
  '/projects/',
  '/projects/holiday-highway-traffic/',
  '/publications/',
  '/people/',
  '/data/',
  '/access/',
  '/simulator/',
  '/news/',
  '/notes/',
  '/notes/access-compared-with-ptai/',
  '/notes/primal-and-dual-walk-access/',
  '/notes/walk-access-to-urban-rail/',
  '/notes/the-group-is-underway/',
  '/notes/highway-safety-collaboration/',
  '/contact/',
  '/terms/'
];
