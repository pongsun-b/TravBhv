/**
 * Rendered contrast and text size on every route, in both themes, at 1440 by 900 and 390 by 844.
 *
 * Every visible text node is measured against the background it sits on (the first ancestor with a
 * background color; for SVG text, the filled shape under it). The run fails when any text is under
 * WCAG AA (4.5:1, or 3:1 at 24px and up or 18.66px bold) or smaller than 16px, and when a state
 * below cannot be reached. Ported from the audit in the redesign prototype's full-shots.mjs.
 *
 * States measured besides each page as it loads: the walk-access map loaded, then its station-count
 * view; the simulator's "Rainy evening" preset; publications searched for "zzzz"; the contact form
 * after an empty submit and after a valid one; each desktop menu open; the phone rail open with each
 * group open in turn.
 *
 *   node scripts/check-contrast.mjs [baseUrl]      (default http://localhost:4180, or SITE_URL)
 *
 * Needs the built site served (npm run build, then npm run serve). Exits with code 1 on any failure.
 */
import { launchBrowser } from './lib/browser.mjs';
import { BASE, ROUTES } from './lib/routes.mjs';

/** Runs in the page: every visible text node, measured against the background it actually sits on. */
const audit = () => {
  /** @param {string} c */
  const parse = (c) => {
    const m = c.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  };
  /** @param {{ r: number, g: number, b: number }} c */
  const lum = ({ r, g, b }) => {
    /** @param {number} v */
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  /** @param {Element} el */
  const bgOf = (el) => {
    for (let e = /** @type {Element | null} */ (el); e; e = e.parentElement) {
      const c = parse(getComputedStyle(e).backgroundColor);
      if (c && c.a > 0) return c;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };
  /** @type {Map<SVGSVGElement, { s: SVGGeometryElement, c: NonNullable<ReturnType<typeof parse>> }[]>} */
  const shapes = new Map();
  /**
   * SVG text sits on the last filled shape drawn before it that covers its center, when there is one.
   * The hit test runs in each shape's own coordinates, so it works off screen too.
   * @param {SVGGraphicsElement} el
   */
  const svgBgOf = (el) => {
    const root = el.ownerSVGElement;
    if (!root) return bgOf(el);
    if (!shapes.has(root)) {
      const list = [];
      for (const s of root.querySelectorAll('*')) {
        if (!(s instanceof SVGGeometryElement) || s.closest('defs, clipPath, mask, pattern, marker, symbol')) continue;
        const cs = getComputedStyle(s);
        const c = parse(cs.fill);
        if (c && c.a > 0 && cs.visibility !== 'hidden' && s.getClientRects().length) list.push({ s, c });
      }
      shapes.set(root, list);
    }
    const r = el.getBoundingClientRect();
    const mid = new DOMPoint(r.left + r.width / 2, r.top + r.height / 2);
    let under = null;
    for (const { s, c } of shapes.get(root) ?? []) {
      // Shapes after the text in the document are drawn over it, not under it.
      if (el.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING) break;
      const m = s.getScreenCTM();
      if (m && s.isPointInFill(mid.matrixTransform(m.inverse()))) under = c;
    }
    return under ?? bgOf(el);
  };
  /** @type {Set<string>} */
  const failures = new Set();
  let checked = 0;
  let smallest = Infinity;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode()); ) {
    const text = (n.textContent ?? '').trim();
    if (!text) continue;
    const el = n.parentElement;
    if (!el || el.closest('.skip-link, .hp, script, style, datalist, select') || !el.getClientRects().length) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden') continue;
    const svg = el instanceof SVGGraphicsElement;
    const fg = parse(svg && /^rgb/.test(cs.fill) ? cs.fill : cs.color);
    if (!fg) continue;
    const bg = svg ? svgBgOf(/** @type {SVGGraphicsElement} */ (el)) : bgOf(el);
    const [hi, lo] = [lum(fg), lum(bg)].sort((x, y) => y - x);
    const ratio = (hi + 0.05) / (lo + 0.05);
    // SVG text is drawn at its font size times the drawing's scale on screen.
    const ctm = svg ? /** @type {SVGGraphicsElement} */ (el).getScreenCTM() : null;
    const size = parseFloat(cs.fontSize) * (ctm ? Math.hypot(ctm.a, ctm.b) : 1);
    smallest = Math.min(smallest, size);
    const min = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700) ? 3 : 4.5;
    checked++;
    const tag = `"${text.slice(0, 36)}" <${el.tagName.toLowerCase()} class="${typeof el.className === 'string' ? el.className : ''}">`;
    if (ratio < min) failures.add(`contrast ${ratio.toFixed(2)} (needs ${min}) ${tag}`);
    if (size < 15.95) failures.add(`text ${size.toFixed(1)}px (needs 16) ${tag}`);
  }
  return { checked, smallest, failures: [...failures] };
};

const browser = await launchBrowser();
/** @type {string[]} */
const problems = [];
/** @param {string} where @param {string} msg */
const note = (where, msg) => problems.push(`${where}: ${msg}`);
let measured = 0;
let states = 0;
let smallest = Infinity;
/** @param {number} ms */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** @param {import('playwright').Page} page @param {string} where */
async function contrast(page, where) {
  const r = await page.evaluate(audit);
  measured += r.checked;
  states++;
  smallest = Math.min(smallest, r.smallest);
  for (const f of r.failures) note(where, f);
  console.log(`${r.failures.length ? 'FAIL' : 'ok  '} ${where}: ${r.checked} text nodes${r.failures.length ? `, ${r.failures.length} problems` : ''}`);
}

/**
 * Brings the page into a state, then measures it. A state that cannot be reached is a failure.
 * @param {import('playwright').Page} page @param {string} where @param {() => Promise<unknown>} reach
 */
async function state(page, where, reach) {
  try {
    await reach();
  } catch (e) {
    note(where, 'could not reach this state: ' + String(e instanceof Error ? e.message : e).split('\n')[0]);
    console.log(`FAIL ${where}: could not reach this state`);
    return;
  }
  await contrast(page, where);
}

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'phone', width: 390, height: 844 }
];

for (const theme of /** @type {const} */ (['light', 'dark'])) {
  for (const vp of VIEWPORTS) {
    const phone = vp.width < 800;
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, colorScheme: theme, hasTouch: phone });
    ctx.setDefaultTimeout(10000);
    await ctx.addInitScript((t) => {
      try {
        localStorage.setItem('tbrg-theme', t);
      } catch {
        /* storage blocked: the color scheme still applies */
      }
    }, theme);
    for (const route of ROUTES) {
      const at = `${route} ${theme} ${vp.name}`;
      const page = await ctx.newPage();
      try {
        await page.goto(BASE + route, { waitUntil: 'load', timeout: 45000 });
        await page.evaluate(() => document.fonts.ready);
        await wait(300);

        if (route === '/access/') {
          await state(page, `${at}, map loaded`, () => page.waitForSelector('[data-map][data-state="ready"]', { state: 'attached', timeout: 20000 }));
          await state(page, `${at}, station-count view`, async () => {
            await page.click('[data-view="stations15"]');
            await wait(300);
          });
        } else {
          await contrast(page, at);
        }

        if (route === '/simulator/') {
          await state(page, `${at}, Rainy evening preset`, async () => {
            await page.click('[data-preset="rainy"]');
            await wait(400);
          });
        } else if (route === '/publications/') {
          await state(page, `${at}, search "zzzz"`, async () => {
            await page.fill('#pub-search', 'zzzz');
            await wait(300);
            if (await page.locator('[data-empty]').isHidden()) throw new Error('the empty state did not show');
          });
        } else if (route === '/contact/') {
          await state(page, `${at}, empty submit`, async () => {
            await page.click('.form__submit button');
            await wait(300);
          });
          await state(page, `${at}, valid submit`, async () => {
            await page.check('input[name="topic"][value="collaboration"]');
            await page.fill('#inq-name', 'Contrast Check');
            await page.fill('#inq-mail', 'contrast@example.org');
            await page.fill('#inq-message', 'Measuring the contrast of the form result.');
            if (await page.locator('#inq-consent').count()) await page.check('#inq-consent');
            await page.click('.form__submit button');
            await page.locator('[data-result], .form-result').first().waitFor({ state: 'visible', timeout: 5000 });
            // Let the 240ms fade finish before measuring.
            await wait(400);
          });
        } else if (route === '/' && !phone) {
          for (const id of ['about', 'tools', 'notes']) {
            await state(page, `${at}, ${id} menu open`, async () => {
              await page.click(`[aria-controls="m-${id}"]`);
              await page.mouse.move(5, 300);
              await wait(300);
              if (!(await page.locator(`#m-${id}`).isVisible())) throw new Error(`#m-${id} did not open`);
            });
          }
          await page.keyboard.press('Escape');
        } else if (route === '/' && phone) {
          await state(page, `${at}, rail open`, async () => {
            await page.click('[data-menu-toggle]');
            await wait(450);
            if (!(await page.locator('#site-nav').isVisible())) throw new Error('the rail did not open');
          });
          for (const id of ['about', 'tools', 'notes']) {
            await state(page, `${at}, rail with ${id} open`, async () => {
              await page.click(`[aria-controls="m-${id}"]`);
              // Let the 200ms group opening and the 100ms hover fades settle.
              await wait(350);
              if (!(await page.locator(`#m-${id} a`).first().isVisible())) throw new Error(`#m-${id} did not open`);
            });
          }
        }
      } catch (e) {
        note(at, 'the page could not be checked: ' + String(e instanceof Error ? e.message : e).split('\n')[0]);
        console.log(`FAIL ${at}: the page could not be checked`);
      }
      await page.close();
    }
    await ctx.close();
  }
}
await browser.close();

console.log(`\n${ROUTES.length} routes, ${states} states, ${measured} text nodes measured, smallest text ${smallest.toFixed(1)}px.`);
if (problems.length) {
  console.log(`\n${problems.length} problems:`);
  for (const p of problems) console.log('FAIL ' + p);
  process.exitCode = 1;
} else {
  console.log('No contrast or text size problems found.');
}
