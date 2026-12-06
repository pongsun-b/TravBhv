/**
 * Behavior checks for the phone menu rail, in both themes (26 checks per theme), with screenshots
 * in reports/shots/rail/ for a read-through. Ported from the redesign prototype's rail-check.mjs.
 *
 *   node scripts/check-rail.mjs [baseUrl]      (default http://localhost:4180, or SITE_URL)
 *
 * Needs the built site served (npm run build, then npm run serve). Exits with code 1 when a check
 * fails, printing each failed check with the theme and the values it saw.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './lib/browser.mjs';
import { BASE, ROUTES } from './lib/routes.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, '..', 'reports', 'shots', 'rail');
fs.mkdirSync(outDir, { recursive: true });

const ARTICLE = ROUTES.find((r) => /^\/notes\/[^/]+\/$/.test(r));
if (!ARTICLE) throw new Error('lib/routes.mjs lists no article page (/notes/<slug>/)');

const browser = await launchBrowser();

/** @type {boolean[]} */
const results = [];
/** @type {string[]} */
const problems = [];
/** @param {string} theme @param {string} label @param {boolean} ok @param {string} [detail] */
const check = (theme, label, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${theme}: ${label}${!ok && detail ? ` (${detail})` : ''}`);
  if (!ok) problems.push(`${theme}: ${label}${detail ? ' (' + detail + ')' : ''}`);
};
/** @param {string} c */
const lum = (c) => {
  const [r, g, b] = (c.match(/\d+/g) ?? ['0', '0', '0']).slice(0, 3).map(Number).map((v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** @param {string} a @param {string} b */
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
/** @type {string[]} */
const edges = [];
/** @param {string} url @param {string} route */
const isAt = (url, route) => new URL(url).href === new URL(BASE + route).href;

for (const theme of ['light', 'dark']) {
  const phone = await browser.newContext({
    viewport: { width: 390, height: 780 },
    reducedMotion: 'reduce',
    hasTouch: true,
    colorScheme: /** @type {'light' | 'dark'} */ (theme)
  });
  phone.setDefaultTimeout(10000);
  await phone.addInitScript((t) => {
    try {
      localStorage.setItem('tbrg-theme', t);
    } catch {
      /* storage blocked: the color scheme still applies */
    }
  }, theme);
  const tab = await phone.newPage();
  /** @type {string[]} */
  const errors = [];
  tab.on('pageerror', (e) => errors.push(e.message));
  try {
    const state = () =>
      tab.evaluate(() => {
        const nav = /** @type {HTMLElement} */ (document.getElementById('site-nav'));
        const r = nav.getBoundingClientRect();
        const toggle = /** @type {HTMLElement} */ (document.querySelector('[data-menu-toggle]'));
        return {
          shown: getComputedStyle(nav).display !== 'none',
          left: r.left,
          right: r.right,
          top: r.top,
          bottom: r.bottom,
          width: r.width,
          headerBottom: /** @type {HTMLElement} */ (document.querySelector('[data-header]')).getBoundingClientRect().bottom,
          expanded: toggle.getAttribute('aria-expanded'),
          label: (toggle.textContent ?? '').trim(),
          focus: /** @type {HTMLElement} */ (document.activeElement).className,
          overflow: /** @type {HTMLElement} */ (document.scrollingElement).scrollWidth - document.documentElement.clientWidth
        };
      });
    // Groups open over 200ms and close in 150ms, keeping their links hidden from sight and focus while closed.
    const open = async () => {
      await tab.waitForTimeout(250);
      return tab.evaluate(() =>
        [...document.querySelectorAll('[data-group]')]
          .filter((g) => getComputedStyle(/** @type {Element} */ (g.querySelector('.menu'))).visibility === 'visible')
          .map((g) => (g.querySelector('[data-group-btn]')?.textContent ?? '').trim())
      );
    };

    await tab.goto(BASE + '/', { waitUntil: 'networkidle' });
    check(theme, 'the menu starts closed', !(await state()).shown);
    await tab.click('[data-menu-toggle]');
    let s = await state();
    check(theme, 'Menu opens a rail on the right edge, 256 pixels wide', s.shown && Math.abs(s.right - 390) < 1 && Math.abs(s.width - 256) < 1 && s.expanded === 'true', `left ${s.left}, right ${s.right}, width ${s.width}`);
    check(theme, 'the rail starts under the header and reaches the bottom of the screen', Math.abs(s.top - s.headerBottom) < 1 && s.bottom >= 779, `top ${s.top}, header ${s.headerBottom}, bottom ${s.bottom}`);
    check(theme, 'the Menu button now reads Close', s.label === 'Close', s.label);
    check(theme, 'the page does not scroll sideways with the rail open', s.overflow <= 0, `overflow ${s.overflow}`);
    check(theme, 'on the home page every group starts closed', (await open()).length === 0);
    // How clearly the rail stands off what lies around it. No minimum applies; reported for the hand-over.
    const colors = await tab.evaluate(() => ({
      rail: getComputedStyle(/** @type {Element} */ (document.getElementById('site-nav'))).backgroundColor,
      header: getComputedStyle(/** @type {Element} */ (document.querySelector('[data-header]'))).backgroundColor,
      hero: getComputedStyle(/** @type {Element} */ (document.querySelector('.hero'))).backgroundColor,
      page: getComputedStyle(document.body).backgroundColor
    }));
    edges.push(`${theme}: rail ${colors.rail}; against header ${ratio(colors.rail, colors.header === 'rgba(0, 0, 0, 0)' ? colors.page : colors.header).toFixed(2)}, against the hero ${ratio(colors.rail, colors.hero).toFixed(2)}, against the page ${ratio(colors.rail, colors.page).toFixed(2)}`);
    const contact = await tab.evaluate(() => getComputedStyle(/** @type {Element} */ (document.querySelector('#site-nav .btn--primary'))).backgroundColor);
    check(theme, 'Contact Us is filled in a color that stands off the rail by 3 to 1 or more', ratio(contact, colors.rail) >= 3, `${contact} on ${colors.rail}`);
    await tab.screenshot({ path: path.join(outDir, `home-${theme}.jpg`), type: 'jpeg', quality: 80 });

    await tab.click('[data-group-btn][aria-controls="m-about"]');
    check(theme, 'a tap opens About', (await open()).join() === 'About');
    await tab.click('[data-group-btn][aria-controls="m-tools"]');
    check(theme, 'opening Tools closes About', (await open()).join() === 'Tools');
    await tab.click('[data-group-btn][aria-controls="m-tools"]');
    check(theme, 'a second tap closes Tools', (await open()).length === 0);
    await tab.keyboard.press('Escape');
    s = await state();
    check(theme, 'Escape closes the rail and returns to the Menu button', !s.shown && /menu-toggle/.test(s.focus) && s.expanded === 'false' && s.label === 'Menu', `focus on "${s.focus}", label ${s.label}`);
    await tab.click('[data-menu-toggle]');
    // A point on the hero's main button: the tap closes the rail and does not follow the link.
    const under = await tab.evaluate(() => {
      const r = /** @type {Element} */ (document.querySelector('.hero .btn--primary')).getBoundingClientRect();
      return [Math.round(r.left + 12), Math.round(r.top + r.height / 2)];
    });
    await tab.mouse.click(under[0], under[1]);
    await tab.waitForTimeout(150);
    check(theme, 'a mouse click on the page closes the rail and does not follow the link under it', !(await state()).shown && isAt(tab.url(), '/'), `${tab.url()} at ${under}`);
    if (!isAt(tab.url(), '/')) await tab.goto(BASE + '/', { waitUntil: 'networkidle' });
    await tab.click('[data-menu-toggle]');
    await tab.touchscreen.tap(under[0], under[1]);
    await tab.waitForTimeout(150);
    check(theme, 'a finger tap on the page closes the rail and does not follow the link under it', !(await state()).shown && isAt(tab.url(), '/'), `${tab.url()} at ${under}`);
    const afterTap = (await state()).focus;
    check(theme, 'after the tap, focus is still on the Menu button', /menu-toggle/.test(afterTap), `focus on "${afterTap}"`);
    if (!isAt(tab.url(), '/')) await tab.goto(BASE + '/', { waitUntil: 'networkidle' });
    await tab.click('[data-menu-toggle]');
    await tab.click('[data-menu-toggle]');
    check(theme, 'the Close button closes the rail', !(await state()).shown);
    await tab.click('[data-menu-toggle]');
    await tab.click('[data-group-btn][aria-controls="m-about"]');
    const rows = await tab.evaluate(() =>
      [...document.querySelectorAll('#site-nav a, #site-nav button')]
        .filter((e) => e.getClientRects().length)
        .map((e) => ({ t: (e.textContent ?? '').trim() || e.getAttribute('aria-label'), h: e.getBoundingClientRect().height, f: parseFloat(getComputedStyle(e).fontSize) }))
    );
    const small = rows.filter((r) => r.h < 43.5 || r.f < 16);
    check(theme, 'every row in the rail is at least 44 pixels tall, with text of 16 pixels or more', small.length === 0, small.map((r) => `${r.t} ${r.h}px, ${r.f}px text`).join('; '));

    // Keyboard: Tab moves through the rail, and leaving the header closes it.
    await tab.keyboard.press('Escape');
    await tab.focus('[data-menu-toggle]');
    await tab.keyboard.press('Enter');
    check(theme, 'Enter on the Menu button opens the rail', (await state()).shown);
    await tab.keyboard.press('Tab');
    check(theme, 'Tab moves into the rail', await tab.evaluate(() => Boolean(document.activeElement?.closest('#site-nav'))));
    const stops = await tab.evaluate(() => [...document.querySelectorAll('#site-nav a, #site-nav button')].filter((e) => e.getClientRects().length).length);
    for (let i = 0; i < stops; i++) await tab.keyboard.press('Tab');
    check(theme, 'tabbing past the rail closes it', !(await state()).shown);

    await tab.goto(BASE + '/research/', { waitUntil: 'networkidle' });
    await tab.click('[data-menu-toggle]');
    const researchOpen = await open();
    check(theme, 'on the Research page the About group starts open', researchOpen.join() === 'About', researchOpen.join() || 'none open');
    const researchMark = await tab.evaluate(() => document.querySelector('#site-nav a[href$="research/"]')?.getAttribute('aria-current'));
    check(theme, 'Research is marked as the current page', researchMark === 'page', `aria-current ${researchMark}`);
    await tab.screenshot({ path: path.join(outDir, `research-${theme}.jpg`), type: 'jpeg', quality: 80 });
    await tab.keyboard.press('Escape');

    await tab.goto(BASE + ARTICLE, { waitUntil: 'networkidle' });
    await tab.click('[data-menu-toggle]');
    const articleOpen = await open();
    const articleMark = await tab.evaluate(() => document.querySelector('#site-nav a[href$="notes/"]')?.getAttribute('aria-current'));
    check(theme, 'on an article the Notes group starts open with Articles marked', articleOpen.join() === 'Notes' && articleMark === 'true', `open ${articleOpen.join() || 'none'}, aria-current ${articleMark}`);
    await tab.keyboard.press('Escape');

    await tab.setViewportSize({ width: 320, height: 640 });
    await tab.click('[data-menu-toggle]');
    await tab.click('[data-group-btn][aria-controls="m-tools"]');
    s = await state();
    check(theme, 'at 320 pixels the rail leaves part of the page visible', s.shown && s.left >= 47 && s.overflow <= 0, `left ${s.left}, overflow ${s.overflow}`);
    const clipped = await tab.evaluate(() =>
      [...document.querySelectorAll('#site-nav a, #site-nav button')]
        .filter((e) => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1)
        .map((e) => (e.textContent ?? '').trim())
    );
    check(theme, 'at 320 pixels no label is cut off', clipped.length === 0, clipped.join('; '));
    await tab.keyboard.press('Escape');

    await tab.setViewportSize({ width: 1440, height: 900 });
    await tab.goto(BASE + '/research/', { waitUntil: 'networkidle' });
    await tab.click('[data-group-btn][aria-controls="m-about"]');
    const menu = await tab.evaluate(() => {
      const m = /** @type {Element} */ (document.getElementById('m-about'));
      return {
        vis: getComputedStyle(m).visibility,
        nav: getComputedStyle(/** @type {Element} */ (document.getElementById('site-nav'))).position,
        header: getComputedStyle(/** @type {Element} */ (document.querySelector('[data-header]'))).backgroundColor,
        panel: getComputedStyle(m).backgroundColor
      };
    });
    check(theme, 'on a desktop the About menu opens under the bar as a charcoal panel', menu.vis === 'visible' && menu.nav !== 'absolute' && menu.panel !== menu.header, JSON.stringify(menu));
    await tab.screenshot({ path: path.join(outDir, `desktop-menu-${theme}.jpg`), type: 'jpeg', quality: 80, clip: { x: 0, y: 0, width: 1440, height: 460 } });
  } catch (e) {
    check(theme, 'the run reached its end', false, `stopped early: ${String(e instanceof Error ? e.message : e).split('\n')[0]}`);
  }
  check(theme, 'no script errors', errors.length === 0, errors.join('; '));
  await phone.close();
}
await browser.close();

console.log('\n' + edges.join('\n'));
console.log(`\n${results.filter(Boolean).length} of ${results.length} rail checks passed.`);
if (problems.length) console.log('\nFailed:\n  ' + problems.join('\n  '));
process.exitCode = problems.length ? 1 : 0;
