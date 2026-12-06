/**
 * Marks the menu link of the current page, for Header and Footer. Compares route ids, which leave out
 * the base path: on GitHub Pages the browser's pathname starts with /TravBhv/, the route id does not.
 *
 * @param {string | null} routeId page.route.id; null on the 404 page
 * @param {string} href a link as site.js writes it, without the leading slash ('/' for the home page)
 * @returns {'page' | 'true' | undefined}
 */
export function ariaCurrent(routeId, href) {
  // Error and 404 pages: nothing is current.
  if (!routeId) return undefined;
  const here = routeId === '/' ? '/' : routeId.slice(1) + '/';
  if (href === here) return 'page';
  // A page below a menu entry marks that entry: notes/[slug]/ marks Articles, projects/[slug]/ marks Projects.
  if (href !== '/' && here.startsWith(href)) return 'true';
  return undefined;
}
