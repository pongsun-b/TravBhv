/**
 * Motion and phone behavior, in both themes: the simulator's result strip and Copy result, the
 * walk-access map's Find and Reset view moves and its gestures, the phone header, the menu rail and
 * its groups, the desktop menus, the hero buttons and the contact form's result. Then, on every route,
 * the full-width lines at phone width and script errors. Ported from the redesign prototype's
 * motion-check.mjs. Screenshots go to reports/shots/motion/.
 *
 *   node scripts/check-motion.mjs [baseUrl]      (default http://localhost:4180, or SITE_URL)
 *
 * Needs the built site served (npm run build, then npm run serve). Each failed check prints FAIL
 * with what it saw; a part that cannot run to its end (a missing element, say) prints one FAIL with
 * the error and the run moves on to the next part. Exits with code 1 when anything fails.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './lib/browser.mjs';
import { BASE, ROUTES } from './lib/routes.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const shots = path.join(here, '..', 'reports', 'shots', 'motion');
fs.mkdirSync(shots, { recursive: true });

const browser = await launchBrowser();
let failures = 0;
let passes = 0;
/** @type {string[]} */
const failed = [];
/** @param {boolean} ok @param {string} label @param {string} [detail] */
const check = (ok, label, detail = '') => {
  if (ok) passes++;
  else {
    failures++;
    failed.push(`${theme}: ${label}${detail ? ` (${detail})` : ''}`);
  }
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? ` (${detail})` : ''}`);
};
/** @param {number} ms */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** @type {string[]} */
const errors = [];
let theme = 'light';

/** @typedef {import('playwright').Page & { cdp: import('playwright').CDPSession | null, done: () => Promise<void> }} CheckPage */
/** @type {Set<import('playwright').BrowserContext>} */
const open = new Set();

/**
 * A fresh browser context on one route, in the current theme.
 * @param {string} route
 * @param {{ width?: number, height?: number, touch?: boolean, reduce?: boolean, perms?: string[] }} [opts]
 * @returns {Promise<CheckPage>}
 */
const page = async (route, { width = 390, height = 844, touch = width < 800, reduce = false, perms = [] } = {}) => {
  const ctx = await browser.newContext({
    viewport: { width, height },
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: reduce ? 'reduce' : 'no-preference',
    colorScheme: /** @type {'light' | 'dark'} */ (theme),
    permissions: perms
  });
  open.add(ctx);
  ctx.setDefaultTimeout(10000);
  await ctx.addInitScript((t) => {
    try {
      localStorage.setItem('tbrg-theme', t);
    } catch {
      /* storage blocked: the color scheme still applies */
    }
  }, theme);
  const p = /** @type {CheckPage} */ (await ctx.newPage());
  p.on('pageerror', (e) => errors.push(`${route}: ${e.message}`));
  await p.goto(BASE + route, { waitUntil: 'networkidle' });
  p.cdp = touch ? await ctx.newCDPSession(p) : null;
  p.done = async () => {
    open.delete(ctx);
    await ctx.close();
  };
  return p;
};

/**
 * Runs one part of the check. If it throws, the part counts one failure with the error, its pages
 * are closed, and the run goes on.
 * @param {string} name @param {() => Promise<void>} run
 */
const part = async (name, run) => {
  try {
    await run();
  } catch (e) {
    check(false, `${name}: the part stopped early`, String(e instanceof Error ? e.message : e).split('\n')[0]);
  }
  for (const ctx of open) await ctx.close().catch(() => {});
  open.clear();
};

/** @param {CheckPage} p @param {string} name @param {import('playwright').PageScreenshotOptions} [opts] */
const shot = (p, name, opts = {}) => p.screenshot({ path: path.join(shots, `${name}-${theme}.jpg`), quality: 78, ...opts });

/**
 * One touch sequence through the browser's own input pipeline, so pointer events and touch-action apply.
 * @param {CheckPage} p @param {number[][]} points @param {number} stepMs
 */
const touchPath = async (p, points, stepMs) => {
  if (!p.cdp) throw new Error('touchPath needs a touch context');
  const cdp = p.cdp;
  /** @param {'touchStart' | 'touchMove' | 'touchEnd'} type @param {number[][]} pts */
  const send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  await send('touchStart', [points[0]]);
  for (const pt of points.slice(1)) {
    await wait(stepMs);
    await send('touchMove', [pt]);
  }
  await wait(stepMs);
  await send('touchEnd', []);
};
/** @param {number} x0 @param {number} y0 @param {number} x1 @param {number} y1 @param {number} n */
const line = (x0, y0, x1, y1, n) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);

for (theme of ['light', 'dark']) {
  console.log(`\n${theme} theme`);

  /* ---------- simulator: result strip and Copy result ---------- */
  await part('simulator strip', async () => {
    const p = await page('/simulator/');
    const strip = () =>
      p.evaluate(() => {
        const s = /** @type {HTMLElement} */ (document.querySelector('.sim-strip'));
        const r = s.getBoundingClientRect();
        return { shown: s.classList.contains('is-shown'), top: Math.round(r.top), dur: getComputedStyle(s).transitionDuration };
      });
    let s = await strip();
    check(s.shown && s.top < 844, 'strip: there on load, with the first controls on the first screen', `shown ${s.shown}, top ${s.top}`);
    await p.evaluate(() => document.querySelector('#sim-distance')?.scrollIntoView({ block: 'center' }));
    await wait(400);
    s = await strip();
    check(s.shown && /0\.22s/.test(s.dur), 'strip: shown at the sliders, sliding over 220ms', s.dur);
    await p.evaluate(() => {
      const el = /** @type {HTMLInputElement} */ (document.querySelector('#sim-distance'));
      el.value = '24';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await wait(60);
    const same = await p.evaluate(() => {
      const strip = [...document.querySelectorAll('.sim-strip__keys li')].map((li) => (li.textContent ?? '').replace(/\s+/g, ' ').trim()).sort();
      const main = [...document.querySelectorAll('[data-legend] li')]
        .map((li) => (li.textContent ?? '').replace(/(\D)(\d)/, '$1 $2').replace(/\s+/g, ' ').trim())
        .sort();
      return { strip, main, ok: strip.length > 0 && JSON.stringify(strip) === JSON.stringify(main) };
    });
    check(same.ok, 'strip: the same shares as the result after a slider move', `strip ${same.strip.join(', ')}; result ${same.main.join(', ')}`);
    await shot(p, 'sim-strip');
    // The buttons only just on screen: 10px of them showing is enough for the strip to leave.
    await p.evaluate(() => {
      const b = /** @type {Element} */ (document.querySelector('.sim__controls .actions'));
      window.scrollTo(0, b.getBoundingClientRect().top + scrollY - innerHeight + 10);
    });
    await wait(400);
    s = await strip();
    check(!s.shown && s.top >= 844, 'strip: leaves as the Reset and Copy result buttons come into view', `top ${s.top}`);
    await p.evaluate(() => document.querySelector('.sim__controls .actions')?.scrollIntoView({ block: 'center' }));
    await wait(400);
    await shot(p, 'sim-buttons');
    await p.evaluate(() => document.querySelector('[data-bar]')?.scrollIntoView({ block: 'center' }));
    await wait(400);
    check(!(await strip()).shown, 'strip: away while the result bar is on screen');
    await p.evaluate(() => window.scrollTo(0, /** @type {HTMLElement} */ (document.querySelector('.site-footer')).offsetTop));
    await wait(400);
    check(!(await strip()).shown, 'strip: away once the controls are off screen');
    await p.done();

    const r = await page('/simulator/', { reduce: true });
    await r.evaluate(() => {
      const b = /** @type {Element} */ (document.querySelector('.sim__controls .actions'));
      window.scrollTo(0, b.getBoundingClientRect().top + scrollY - innerHeight + 10);
    });
    await wait(400);
    await r.evaluate(() => document.querySelector('#sim-distance')?.scrollIntoView({ block: 'center' }));
    const mid = await r.evaluate(
      () =>
        new Promise((res) =>
          setTimeout(() => {
            const s = /** @type {Element} */ (document.querySelector('.sim-strip'));
            res({ o: Number(getComputedStyle(s).opacity), tr: getComputedStyle(s).transform });
          }, 60)
        )
    );
    check(mid.tr === 'none' && mid.o > 0 && mid.o < 1, 'strip: with reduced motion it fades instead of sliding', `opacity ${mid.o.toFixed(2)}, transform ${mid.tr}`);
    await r.done();
  });

  await part('simulator Copy result', async () => {
    const d = await page('/simulator/', { width: 1440, height: 900, perms: ['clipboard-read', 'clipboard-write'] });
    await d.evaluate(() => document.querySelector('#sim-distance')?.scrollIntoView({ block: 'center' }));
    await wait(400);
    const wideStrip = await d.evaluate(() => {
      const s = document.querySelector('.sim-strip');
      return s ? (s.classList.contains('is-shown') ? 'shown' : 'away') : 'no .sim-strip on the page';
    });
    check(wideStrip === 'away', 'strip: none on the two-column layout', wideStrip);
    const copy = () =>
      d.evaluate(() => {
        const b = /** @type {Element} */ (document.querySelector('[data-copy]'));
        const vis = [...b.children].filter((c) => getComputedStyle(c).opacity === '1').map((c) => c.textContent);
        return {
          w: Math.round(b.getBoundingClientRect().width),
          state: b.getAttribute('data-state'),
          vis: vis.join(),
          status: document.querySelector('[data-copy] + [role=status]')?.textContent ?? '(no status element after the button)'
        };
      });
    const c0 = await copy();
    await d.click('[data-copy]');
    const fading = await d.evaluate(
      () => new Promise((res) => setTimeout(() => res(Number(getComputedStyle(/** @type {Element} */ (document.querySelector('[data-copy] [data-for=done]'))).opacity)), 60))
    );
    await wait(250);
    const c1 = await copy();
    check(c1.state === 'done' && c1.vis === 'Copied' && fading > 0 && fading < 1, 'copy: the label fades to Copied', `state ${c1.state}, showing ${c1.vis}, halfway ${fading.toFixed(2)}`);
    check(c1.w === c0.w, 'copy: the button keeps its width', `${c0.w} and ${c1.w}px`);
    check(c1.status === 'Result copied', 'copy: screen readers hear Result copied', c1.status);
    check((await d.getByRole('button', { name: 'Copy result', exact: true }).count()) === 1, 'copy: the button is still named Copy result');
    await d.evaluate(() => document.querySelector('[data-copy]')?.scrollIntoView({ block: 'center' }));
    await d.mouse.move(5, 5);
    await wait(200);
    await shot(d, 'copy-done', { clip: { x: 0, y: 300, width: 1440, height: 300 } });
    await wait(2100);
    const back = await copy();
    check(back.vis === 'Copy result', 'copy: back to Copy result after 2s', back.vis);
    await d.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error('refused'));
    });
    await d.click('[data-copy]');
    await wait(250);
    const c2 = await copy();
    check(c2.vis === 'Copy failed' && c2.status === 'Copy failed' && c2.w === c0.w, 'copy: a refused copy says Copy failed, at the same width', `showing ${c2.vis}, status ${c2.status}, ${c2.w}px`);
    await d.done();
  });

  /* ---------- map: Find and Reset view move, gestures as before ---------- */
  await part('map', async () => {
    /** @param {CheckPage} p */
    const pixels = (p) =>
      p.evaluate(() => {
        const c = /** @type {HTMLCanvasElement} */ (document.querySelector('.map__canvas canvas'));
        const s = c.toDataURL();
        let h = 0;
        for (let i = 0; i < s.length; i += 7) h = (h * 31 + s.charCodeAt(i)) | 0;
        return h;
      });
    /** @param {CheckPage} p */
    const ready = (p) => p.waitForSelector('[data-map][data-state="ready"]', { state: 'attached', timeout: 20000 });
    /** @param {CheckPage} p */
    const center = (p) =>
      p.evaluate(() => {
        const r = /** @type {Element} */ (document.querySelector('.map__canvas canvas')).getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
    /** @param {CheckPage} p */
    const find = async (p) => {
      await p.fill('#station-find', 'Asok');
      await p.press('#station-find', 'Enter');
    };
    const d = await page('/access/', { width: 1440, height: 900 });
    await ready(d);
    await d.evaluate(() => document.querySelector('.map__canvas')?.scrollIntoView({ block: 'center' }));
    await wait(300);
    const c = await center(d);
    await d.mouse.move(c.x, c.y);
    const y0 = await d.evaluate(() => scrollY);
    const px0 = await pixels(d);
    await d.mouse.wheel(0, -200);
    await wait(300);
    check((await d.evaluate(() => scrollY)) === y0 && (await pixels(d)) !== px0, 'map: the wheel zooms the map, as before');
    await d.click('[data-reset]');
    await wait(700);
    const before = await pixels(d);
    await find(d);
    await wait(200);
    const during = await pixels(d);
    await wait(600);
    const ref = await pixels(d);
    await wait(100);
    check(during !== before && during !== ref && ref === (await pixels(d)), 'map: Find moves the view over 450ms and settles');
    await shot(d, 'map-find');
    await d.click('[data-reset]');
    await wait(200);
    const resetMid = await pixels(d);
    await wait(600);
    check(resetMid !== (await pixels(d)), 'map: Reset view moves the view over time');
    await find(d);
    await wait(150);
    const c2 = await center(d);
    await d.mouse.move(c2.x, c2.y);
    await d.mouse.wheel(0, 100);
    await wait(700);
    check((await pixels(d)) !== ref, 'map: a wheel turn during the move stops it where it is');
    await d.done();

    const r = await page('/access/', { width: 1440, height: 900, reduce: true });
    await ready(r);
    await r.evaluate(() => document.querySelector('.map__canvas')?.scrollIntoView({ block: 'center' }));
    await find(r);
    await wait(60);
    const early = await pixels(r);
    await wait(600);
    check(early === (await pixels(r)), 'map: with reduced motion Find jumps');
    await r.done();

    const p = await page('/access/');
    await ready(p);
    await p.evaluate(() => document.querySelector('.map__canvas')?.scrollIntoView({ block: 'center' }));
    await wait(300);
    const pc = await center(p);
    const py = await p.evaluate(() => scrollY);
    const ppx = await pixels(p);
    await touchPath(p, line(pc.x, pc.y, pc.x - 20, pc.y - 120, 8), 16);
    await wait(200);
    check((await pixels(p)) !== ppx && (await p.evaluate(() => scrollY)) === py, 'map: one finger moves the map on a phone, as before');
    await p.done();
  });

  /* ---------- phone header ---------- */
  await part('header', async () => {
    /** @param {CheckPage} p */
    const head = (p) =>
      p.evaluate(() => {
        const h = /** @type {Element} */ (document.querySelector('[data-header]'));
        const r = h.getBoundingClientRect();
        const a = getComputedStyle(h, '::after');
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), line: a.visibility, opacity: getComputedStyle(h).opacity, tr: getComputedStyle(h).transform };
      });
    /** @param {CheckPage} p @param {number} y */
    const to = async (p, y) => {
      await p.evaluate((y) => window.scrollTo(0, y), y);
      await wait(350);
    };
    const p = await page('/publications/');
    check((await head(p)).line === 'hidden', 'header: no line at the top of the page');
    await to(p, 3000);
    let h = await head(p);
    check(h.bottom <= 0, 'header: leaves on scroll down', `bottom ${h.bottom}`);
    await to(p, 2970);
    h = await head(p);
    check(h.top === 0 && h.line === 'visible', 'header: back on scroll up, its lower edge marked', `top ${h.top}, line ${h.line}`);
    await shot(p, 'header-back');
    await to(p, 3400);
    await p.evaluate(() => /** @type {HTMLElement} */ (document.querySelector('[data-menu-toggle]')).focus());
    await wait(300);
    check((await head(p)).top === 0, 'header: keyboard focus brings it back');
    await p.tap('[data-menu-toggle]');
    await wait(400);
    await to(p, 3800);
    h = await head(p);
    const railIn = await p.evaluate(() => {
      const r = /** @type {Element} */ (document.querySelector('#site-nav')).getBoundingClientRect();
      return Math.round(r.bottom) <= innerHeight && r.left < innerWidth;
    });
    check(h.top === 0 && railIn, 'header: stays, with the rail, while the rail is open', `top ${h.top}, rail on screen ${railIn}`);
    await p.done();

    const r = await page('/publications/', { reduce: true });
    await to(r, 3000);
    h = await head(r);
    check(h.tr === 'none' && h.opacity === '0', 'header: with reduced motion it fades instead of sliding', `transform ${h.tr}, opacity ${h.opacity}`);
    await r.done();

    const d = await page('/publications/', { width: 1440, height: 900 });
    await to(d, 3000);
    await to(d, 2900);
    const hidden = await d.evaluate(() => document.querySelector('[data-header]')?.classList.contains('is-hidden'));
    const dh = await head(d);
    check(!hidden && dh.bottom <= 0, 'header: on a desktop it scrolls with the page, as before', `is-hidden ${hidden}, bottom ${dh.bottom}`);
    await d.done();
  });

  /* ---------- rail: swipe to close, groups ---------- */
  await part('rail gestures', async () => {
    /** @param {CheckPage} p */
    const rail = (p) =>
      p.evaluate(() => {
        const n = /** @type {Element} */ (document.getElementById('site-nav'));
        const r = n.getBoundingClientRect();
        return {
          left: r.left,
          right: r.right,
          width: r.width,
          top: r.top,
          shown: getComputedStyle(n).display !== 'none',
          open: Boolean(document.querySelector('[data-header]')?.classList.contains('is-open')),
          label: document.querySelector('[data-menu-toggle]')?.textContent?.trim()
        };
      });
    /** @param {CheckPage} p */
    const openRail = async (p) => {
      await p.tap('[data-menu-toggle]');
      await wait(450);
      // Right after a flick, Chrome spends the next tap on stopping the fling and sends no click, as a
      // phone does. A second tap then opens the rail.
      if (!(await rail(p)).open) {
        await p.tap('[data-menu-toggle]');
        await wait(450);
      }
      return rail(p);
    };
    const p = await page('/');
    let r0 = await openRail(p);
    const y = Math.round(r0.top + 400);
    // A slow drag of 100px over 1.5s: past 30% of the width, below the flick speed.
    const sampler = p.evaluate(() => new Promise((res) => setTimeout(() => res(/** @type {Element} */ (document.getElementById('site-nav')).getBoundingClientRect().left), 900)));
    await touchPath(p, line(r0.left + 40, y, r0.left + 140, y, 25), 60);
    const midLeft = /** @type {number} */ (await sampler);
    await wait(400);
    let s = await rail(p);
    check(midLeft > r0.left + 20, 'rail: follows the finger to the right', `left ${Math.round(r0.left)} to ${Math.round(midLeft)}`);
    check(!s.open && !s.shown && s.label === 'Menu', 'rail: closes when let go past 30% of its width', `open ${s.open}, label ${s.label}`);
    r0 = await openRail(p);
    await touchPath(p, line(r0.left + 40, y, r0.left + 80, y, 4), 20);
    await wait(400);
    check(!(await rail(p)).open, 'rail: closes on a short fast flick');
    r0 = await openRail(p);
    await touchPath(p, line(r0.left + 40, y, r0.left + 80, y, 20), 60);
    await wait(450);
    s = await rail(p);
    check(s.open && Math.abs(s.right - 390) < 1, 'rail: slides back after a short slow drag', `open ${s.open}, right ${s.right}`);
    const leftSample = p.evaluate(
      () =>
        new Promise((res) =>
          setTimeout(
            () =>
              res({
                left: /** @type {Element} */ (document.getElementById('site-nav')).getBoundingClientRect().left,
                fill: getComputedStyle(/** @type {Element} */ (document.querySelector('[data-header]')), '::before').content !== 'none'
              }),
            700
          )
        )
    );
    await touchPath(p, line(r0.left + 150, y, r0.left + 0, y, 20), 50);
    const ls = /** @type {{ left: number, fill: boolean }} */ (await leftSample);
    await wait(450);
    s = await rail(p);
    check(ls.left < r0.left && ls.left > r0.left - 17 && ls.fill && s.open && Math.abs(s.right - 390) < 1, 'rail: dragged left it gives less than 16px, filled at the edge, and comes back', `moved ${Math.round(r0.left - ls.left)}px, edge filled ${ls.fill}`);
    await shot(p, 'rail-open');
    // A swipe that starts on a link closes the rail and does not follow the link.
    const link = await p.evaluate(() => {
      const r = /** @type {Element} */ (document.querySelector('#site-nav .group__link')).getBoundingClientRect();
      return [r.left + 10, r.top + r.height / 2];
    });
    await touchPath(p, line(link[0], link[1], link[0] + 60, link[1], 4), 20);
    await wait(400);
    check(!(await rail(p)).open && new URL(p.url()).href === new URL(BASE + '/').href, 'rail: a swipe that starts on a link closes the rail without following the link', p.url());
    await p.done();

    // On a short screen the rail scrolls: a vertical drag inside it scrolls and leaves it open.
    const q = await page('/research/', { height: 520 });
    r0 = await openRail(q);
    await touchPath(q, line(r0.left + 120, 470, r0.left + 124, 200, 12), 30);
    await wait(500);
    const sc = await q.evaluate(() => /** @type {Element} */ (document.getElementById('site-nav')).scrollTop);
    check(sc > 0 && (await rail(q)).open, 'rail: a vertical drag scrolls inside the rail and leaves it open', `scrolled ${sc}px`);
    await q.done();
  });

  await part('rail groups', async () => {
    // Groups: open over 200ms with the arrow, close in 150ms, change at once from the keyboard.
    const g = await page('/');
    await g.tap('[data-menu-toggle]');
    await wait(450);
    const grow = await g.evaluate(
      () =>
        new Promise((res) => {
          const grp = /** @type {Element} */ (document.querySelector('[data-group]:has(#m-about)'));
          const m = /** @type {Element} */ (document.getElementById('m-about'));
          grp.querySelector('[data-group-btn]')?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
          setTimeout(() => {
            const mid = { h: m.getBoundingClientRect().height, o: Number(getComputedStyle(m).opacity) };
            setTimeout(
              () =>
                res({
                  mid,
                  end: m.getBoundingClientRect().height,
                  svg: getComputedStyle(/** @type {Element} */ (grp.querySelector('svg'))).transitionDuration,
                  rows: getComputedStyle(grp).transitionDuration
                }),
              300
            );
          }, 70);
        })
    );
    check(grow.mid.h > 0 && grow.mid.h < grow.end && grow.mid.o > 0 && grow.mid.o < 1, 'groups: About opens over time, its links fading in', `${Math.round(grow.mid.h)} of ${Math.round(grow.end)}px, opacity ${grow.mid.o.toFixed(2)}`);
    check(grow.svg === '0.2s' && grow.rows === '0.2s', 'groups: the arrow turns over the same 200ms', `arrow ${grow.svg}, rows ${grow.rows}`);
    await shot(g, 'rail-group');
    const shut = await g.evaluate(
      () =>
        new Promise((res) => {
          const m = /** @type {Element} */ (document.getElementById('m-about'));
          document.querySelector('[aria-controls="m-about"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
          setTimeout(() => res(getComputedStyle(m).visibility), 220);
        })
    );
    check(shut === 'hidden', 'groups: About closes within 150ms', `visibility ${shut} at 220ms`);
    const key = await g.evaluate(
      () =>
        new Promise((res) => {
          const m = /** @type {Element} */ (document.getElementById('m-tools'));
          const b = /** @type {HTMLElement} */ (document.querySelector('[aria-controls="m-tools"]'));
          b.focus();
          b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
          requestAnimationFrame(() => {
            const h0 = m.getBoundingClientRect().height;
            setTimeout(() => res({ h0, h1: m.getBoundingClientRect().height }), 300);
          });
        })
    );
    check(key.h0 > 0 && Math.abs(key.h0 - key.h1) < 1, 'groups: from the keyboard Tools opens at once', `${Math.round(key.h0)} then ${Math.round(key.h1)}px`);
    const press = await g.evaluate(() => getComputedStyle(document.documentElement).webkitTapHighlightColor);
    if (!g.cdp) throw new Error('no CDP session on the phone page');
    const cdp = g.cdp;
    const doc = await cdp.send('Runtime.evaluate', { expression: 'document' });
    const listeners = await cdp.send('DOMDebugger.getEventListeners', { objectId: String(doc.result.objectId) });
    check(press === 'rgba(0, 0, 0, 0)' && listeners.listeners.some((l) => l.type === 'touchstart' && l.passive), 'iPhone: no gray tap flash, and a passive touch listener turns on the press effect', `tap highlight ${press}`);
    await g.done();
  });

  /* ---------- desktop menus ---------- */
  await part('desktop menus', async () => {
    const d = await page('/', { width: 1440, height: 900 });
    /** @param {string} id */
    const menu = (id) =>
      d.evaluate((id) => {
        const cs = getComputedStyle(/** @type {Element} */ (document.getElementById(id)));
        return { o: Number(cs.opacity), v: cs.visibility };
      }, id);
    const first = await d.evaluate(
      () =>
        new Promise((res) => {
          document.querySelector('[aria-controls="m-about"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
          setTimeout(() => res(Number(getComputedStyle(/** @type {Element} */ (document.getElementById('m-about'))).opacity)), 60);
        })
    );
    await wait(300);
    check(first > 0 && first < 1, 'menus: the first menu grows in', `opacity ${first.toFixed(2)} at 60ms`);
    const sw = await d.evaluate(
      () =>
        new Promise((res) => {
          document.querySelector('[aria-controls="m-tools"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
          requestAnimationFrame(() =>
            res({
              tools: Number(getComputedStyle(/** @type {Element} */ (document.getElementById('m-tools'))).opacity),
              about: getComputedStyle(/** @type {Element} */ (document.getElementById('m-about'))).visibility
            })
          );
        })
    );
    check(sw.tools === 1 && sw.about === 'hidden', 'menus: moving to the next menu shows it at once', `Tools opacity ${sw.tools}, About ${sw.about}`);
    await shot(d, 'menu-tools', { clip: { x: 0, y: 0, width: 1440, height: 360 } });
    const fade = await d.evaluate(
      () =>
        new Promise((res) => {
          document.querySelector('h1')?.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
          setTimeout(() => res(Number(getComputedStyle(/** @type {Element} */ (document.getElementById('m-tools'))).opacity)), 50);
        })
    );
    await wait(200);
    const after = await menu('m-tools');
    check(fade > 0 && fade < 1 && after.v === 'hidden', 'menus: a click outside fades the menu out within 120ms', `opacity ${fade.toFixed(2)} at 50ms, then ${after.v}`);
    await d.click('[aria-controls="m-about"]');
    await wait(300);
    await d.keyboard.press('Escape');
    const esc = await menu('m-about');
    check(esc.v === 'hidden' && esc.o === 0, 'menus: Escape closes at once', `${esc.v}, opacity ${esc.o}`);
    // Hero buttons keep their own widths on a desktop.
    const wide = await d.evaluate(() => [...document.querySelectorAll('.hero .actions .btn')].map((b) => Math.round(b.getBoundingClientRect().width)));
    check(wide.length === 2 && wide.every((w) => w < 400), 'hero: on a desktop the buttons keep their own widths', wide.join(' and ') || 'no buttons');
    await d.done();
  });

  /* ---------- hero buttons on phones ---------- */
  await part('hero on a phone', async () => {
    const p = await page('/');
    const w = await p.evaluate(() => {
      const row = /** @type {Element} */ (document.querySelector('.hero .actions'));
      return { row: Math.round(row.getBoundingClientRect().width), btns: [...row.querySelectorAll('.btn')].map((b) => Math.round(b.getBoundingClientRect().width)) };
    });
    check(w.btns.length === 2 && w.btns.every((b) => b === w.row), 'hero: on a phone both buttons take the full width', `${w.btns.join(' and ')} of ${w.row}px`);
    await shot(p, 'hero-buttons');
    await p.done();
  });

  /* ---------- contact form: errors and the result ---------- */
  for (const reduce of [false, true]) {
    await part(reduce ? 'inquiry result, reduced motion' : 'inquiry result', async () => {
      const p = await page('/contact/', { reduce });
      // The consent box exists only when the form posts to the server (VITE_ENQUIRY_MODE unset).
      const serverMode = (await p.locator('#inq-consent').count()) > 0;
      if (!reduce) {
        await p.click('.form__submit button');
        await wait(300);
        const errs = await p.evaluate(() =>
          [...document.querySelectorAll('.field__error')].filter((e) => e.getClientRects().length && (e.textContent ?? '').trim()).map((e) => (e.textContent ?? '').trim())
        );
        // Topic, name, email and message, plus consent in server mode.
        const want = serverMode ? 5 : 4;
        check(errs.length === want && errs.every((e) => e.startsWith('Error: ')), `inquiry: an empty submit shows ${want} errors, each starting with "Error: "`, errs.join(' | ') || 'none shown');
      }
      await p.check('input[name="topic"][value="collaboration"]');
      await p.fill('#inq-name', 'Test Reader');
      await p.fill('#inq-mail', 'reader@example.org');
      await p.fill('#inq-message', 'Checking how the result of the form appears.');
      if (serverMode) await p.check('#inq-consent');
      // The server answers before the result shows, so time the fade from the first frame it is drawn.
      const mid = await p.evaluate(
        () =>
          new Promise((res) => {
            /** @type {HTMLFormElement} */ (document.querySelector('[data-enquiry]')).requestSubmit();
            const t0 = performance.now();
            const look = () => {
              const r = [...document.querySelectorAll('[data-result], .form-result')].find((e) => e.getClientRects().length);
              if (r) {
                setTimeout(() => {
                  const cs = getComputedStyle(r);
                  res({ o: Number(cs.opacity), tr: cs.transform });
                }, 60);
              } else if (performance.now() - t0 > 5000) res(null);
              else requestAnimationFrame(look);
            };
            look();
          })
      );
      await wait(350);
      const end = await p.evaluate(() => {
        const r = [...document.querySelectorAll('[data-result], .form-result')].find((e) => e.getClientRects().length);
        return r ? getComputedStyle(r).opacity : 'no result';
      });
      const seen = mid ? `opacity ${mid.o.toFixed(2)} at 60ms, transform ${mid.tr}, then ${end}` : 'no result within 5s';
      if (!reduce) {
        check(Boolean(mid) && mid.o > 0 && mid.o < 1 && mid.tr !== 'none' && end === '1', 'inquiry: the result fades in and rises', seen);
        if (serverMode) {
          const ref = await p.evaluate(() => document.querySelector('.form-result code')?.textContent?.trim() ?? '');
          check(ref.length > 0, 'inquiry: the server result gives a reference', ref || 'no reference');
        } else {
          const href = await p.evaluate(() => document.querySelector('[data-result] a[href^="mailto:"]')?.getAttribute('href') ?? '');
          const subject = href ? new URL(href).searchParams.get('subject') : null;
          check(subject === 'Collaboration: Test Reader', 'inquiry: the email subject reads "{topic}: {name}"', subject ?? `no mailto link (${href})`);
        }
        await p.evaluate(() => [...document.querySelectorAll('[data-result], .form-result')].find((e) => e.getClientRects().length)?.scrollIntoView({ block: 'center' }));
        await shot(p, 'inquiry-result');
      } else {
        check(Boolean(mid) && mid.o > 0 && mid.o < 1 && mid.tr === 'none', 'inquiry: with reduced motion it only fades', seen);
      }
      await p.done();
    });
  }
}

/* ---------- every page: full-width lines on a phone, script errors ---------- */
theme = 'light';
console.log('\nevery page');
/** @type {{ n: number, route: string, found?: string[] }} */
let worst = { n: 0, route: '' };
await part('lines', async () => {
  for (const route of ROUTES) {
    const p = await page(route);
    await p.evaluate(() => window.scrollTo(0, 200));
    await wait(150);
    // Lines that run across at least 90% of the screen, outside data tables and form controls.
    const found = await p.evaluate(() => {
      const vw = innerWidth;
      /** @type {string[]} */
      const out = [];
      for (const el of document.querySelectorAll('body *')) {
        if (el.closest('table, input, select, textarea, button, .btn, .seg, svg')) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none') continue;
        const r = el.getBoundingClientRect();
        const name = `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}`;
        if (r.width >= 0.9 * vw && cs.visibility !== 'hidden') {
          for (const side of /** @type {const} */ (['Top', 'Bottom'])) {
            if (parseFloat(cs[`border${side}Width`]) > 0 && cs[`border${side}Style`] !== 'none') out.push(`${name} border-${side.toLowerCase()}`);
          }
        }
        for (const pe of ['::before', '::after']) {
          const ps = getComputedStyle(el, pe);
          if (ps.content === 'none' || ps.display === 'none' || ps.visibility === 'hidden') continue;
          const h = parseFloat(ps.height);
          const w = parseFloat(ps.width) || r.width;
          if (h > 0 && h <= 3 && w >= 0.9 * vw && ps.backgroundColor !== 'rgba(0, 0, 0, 0)') out.push(`${name}${pe}`);
        }
      }
      return out;
    });
    if (found.length > worst.n) worst = { n: found.length, route, found };
    if (found.length > 2) check(false, `lines: ${route} has more than two full-width lines`, found.join(', '));
    await p.done();
    const d = await page(route, { width: 1440, height: 900 });
    await d.done();
  }
});
check(worst.n <= 2, 'lines: every page at phone width has at most two full-width lines', `most: ${worst.n}${worst.found ? ` on ${worst.route}: ${worst.found.join(', ')}` : ''}`);
check(errors.length === 0, `no script errors on ${ROUTES.length} routes at phone and desktop width, or in the parts above`, errors.join('; '));

await browser.close();
console.log(`\n${passes} passed, ${failures} failed`);
if (failed.length) console.log('\nFailed:\n  ' + failed.join('\n  '));
process.exitCode = failures ? 1 : 0;
