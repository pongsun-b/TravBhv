/**
 * Color pairings from the design tokens, without a browser.
 *
 * Reads src/lib/tokens.css (the light :root block and the dark block, parsed the way
 * tokens-export.mjs does it) and measures every text and control pairing the site renders in both
 * themes. Text needs 4.5:1; the panel button edge and the large numbers need 3:1. A pairing under
 * its minimum, or a token that is missing, fails the run with exit code 1.
 *
 * Then it reports, without judging: the map bands against the map surface, the mode colors against
 * the panel, and the holiday traffic route colors that are hard to tell apart.
 *
 *   node scripts/check-colours.mjs
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const css = readFileSync(join(root, 'src/lib/tokens.css'), 'utf8');

/** The body of the first rule whose selector starts at `selector`. */
function block(selector) {
  const start = css.indexOf(selector);
  if (start === -1) return '';
  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open);
  return css.slice(open + 1, close);
}

/** @param {string} body */
function parse(body) {
  /** @type {Record<string, string>} */
  const out = {};
  const re = /(--[a-z0-9-]+)\s*:\s*([^;]+);/gi;
  let m;
  while ((m = re.exec(body))) out[m[1]] = m[2].replace(/\s+/g, ' ').trim();
  return out;
}

const light = parse(block(':root {'));
const themes = {
  light,
  // The dark block only overrides; everything else, aliases included, comes from :root.
  dark: { ...light, ...parse(block("[data-theme='dark'] {")) }
};

let failures = 0;
/** @param {string} msg */
const fail = (msg) => {
  failures++;
  console.log('FAIL ' + msg);
};

/**
 * A token's color as #rrggbb, with var() aliases followed.
 * @param {Record<string, string>} t
 * @param {string} name
 * @returns {string | null}
 */
function color(t, name, depth = 0) {
  const v = t[name];
  if (v === undefined || depth > 8) return null;
  const alias = v.match(/^var\((--[a-z0-9-]+)\)$/i);
  if (alias) return color(t, alias[1], depth + 1);
  const hex = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!hex) return null;
  const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1];
  return '#' + h.toLowerCase();
}

/* luminance() and ratio() as in the redesign generator's directions.mjs. */
/** @param {string} hex */
function luminance(hex) {
  const c = hex.replace('#', '');
  const v = [0, 2, 4].map((i) => {
    const x = parseInt(c.slice(i, i + 2), 16) / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}

/** @param {string} a @param {string} b */
function ratio(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100;
}

/* Every text and control pairing the site renders (the generator's full.mjs, design pairings),
   plus the three hover swaps, which are aliases today but separate tokens. */
const PAIRINGS = [
  ['Text on background', '--text', '--bg', 4.5],
  ['Secondary text on background', '--text-2', '--bg', 4.5],
  ['Text on panel', '--surface-text', '--surface', 4.5],
  ['Secondary text on panel', '--surface-text-2', '--surface', 4.5],
  ['Label on accent', '--accent-text', '--accent', 4.5],
  ['Text on the phone menu rail', '--accent-text', '--accent', 4.5],
  ['Label on panel button', '--on-surface-btn-text', '--on-surface-btn', 4.5],
  ['Panel button against panel', '--on-surface-btn', '--surface', 3],
  ['Headline number on background', '--stat-num', '--bg', 3],
  ['Error text on background', '--error', '--bg', 4.5],
  ['Confirmation text on background', '--ok', '--bg', 4.5],
  ['Header hover', '--hover-text', '--hover-bg', 4.5],
  ['Panel link hover', '--panel-hover-text', '--panel-hover-bg', 4.5],
  ['Panel button hover', '--panel-btn-hover-text', '--panel-btn-hover-bg', 4.5]
];

let measured = 0;
for (const [name, t] of Object.entries(themes)) {
  console.log(`\n${name} theme`);
  for (const [label, fgName, bgName, min] of PAIRINGS) {
    const fg = color(t, String(fgName));
    const bg = color(t, String(bgName));
    if (!fg || !bg) {
      fail(`${name}: ${label}: ${!fg ? fgName : bgName} is missing from tokens.css or is not a solid hex color`);
      continue;
    }
    measured++;
    const r = ratio(fg, bg);
    if (r < Number(min)) fail(`${r.toFixed(2)} (needs ${min}) ${label}, ${fg} on ${bg}`);
    else console.log(`ok   ${r.toFixed(2)} ${label}, ${fg} on ${bg}`);
  }

  // Reported for reading. The map and chart colors are data colors; no minimum applies.
  const surface = color(t, '--surface');
  if (!surface) continue;
  /** @param {string} prefix @param {string[]} keys */
  const against = (prefix, keys) =>
    keys
      .map((k) => {
        const c = color(t, prefix + k);
        return c ? `${k} ${ratio(c, surface).toFixed(2)}` : `${k} missing`;
      })
      .join(', ');
  console.log(`info walk-time bands against the map surface ${surface}: ${against('--band-', ['1', '2', '3', '4'])}`);
  console.log(`info station-count bands against the map surface: ${against('--primal-', ['0', '1', '2', '3', '4'])}`);
  console.log(`info mode colors against the panel: ${against('--mode-', ['rail', 'car', 'bus', 'moto', 'walk'])}`);
}

/* ------------------------------------------------ holiday route colors ---- */

/** CIELAB of a #rrggbb color (D65). @param {string} hex */
function lab(hex) {
  const lin = [0, 2, 4].map((i) => {
    const x = parseInt(hex.slice(1 + i, 3 + i), 16) / 255;
    return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  });
  const [r, g, b] = lin;
  const xyz = [
    (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047,
    0.2126 * r + 0.7152 * g + 0.0722 * b,
    (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883
  ].map((v) => (v > 216 / 24389 ? Math.cbrt(v) : (24389 / 27 * v + 16) / 116));
  return [116 * xyz[1] - 16, 500 * (xyz[0] - xyz[1]), 200 * (xyz[1] - xyz[2])];
}

/** CIEDE2000 color difference. Under about 10, two small map marks are hard to tell apart. */
function deltaE(/** @type {string} */ a, /** @type {string} */ b) {
  const [L1, a1, b1] = lab(a);
  const [L2, a2, b2] = lab(b);
  const rad = Math.PI / 180;
  const C1 = Math.hypot(a1, b1);
  const C2 = Math.hypot(a2, b2);
  const Cm = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Cm ** 7 / (Cm ** 7 + 25 ** 7)));
  const a1p = (1 + G) * a1;
  const a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1);
  const C2p = Math.hypot(a2p, b2);
  const hue = (/** @type {number} */ y, /** @type {number} */ x) => {
    const h = Math.atan2(y, x) / rad;
    return h < 0 ? h + 360 : h;
  };
  const h1p = hue(b1, a1p);
  const h2p = hue(b2, a2p);
  const dL = L2 - L1;
  const dC = C2p - C1p;
  let dh = 0;
  if (C1p * C2p !== 0) {
    dh = h2p - h1p;
    if (dh > 180) dh -= 360;
    else if (dh < -180) dh += 360;
  }
  const dH = 2 * Math.sqrt(C1p * C2p) * Math.sin((dh / 2) * rad);
  const Lm = (L1 + L2) / 2;
  const Cpm = (C1p + C2p) / 2;
  let hm = h1p + h2p;
  if (C1p * C2p !== 0) {
    if (Math.abs(h1p - h2p) > 180) hm += h1p + h2p < 360 ? 360 : -360;
    hm /= 2;
  }
  const T =
    1 -
    0.17 * Math.cos((hm - 30) * rad) +
    0.24 * Math.cos(2 * hm * rad) +
    0.32 * Math.cos((3 * hm + 6) * rad) -
    0.2 * Math.cos((4 * hm - 63) * rad);
  const dTheta = 30 * Math.exp(-(((hm - 275) / 25) ** 2));
  const Rc = 2 * Math.sqrt(Cpm ** 7 / (Cpm ** 7 + 25 ** 7));
  const Sl = 1 + (0.015 * (Lm - 50) ** 2) / Math.sqrt(20 + (Lm - 50) ** 2);
  const Sc = 1 + 0.045 * Cpm;
  const Sh = 1 + 0.015 * Cpm * T;
  const Rt = -Math.sin(2 * dTheta * rad) * Rc;
  return Math.sqrt((dL / Sl) ** 2 + (dC / Sc) ** 2 + (dH / Sh) ** 2 + Rt * (dC / Sc) * (dH / Sh));
}

{
  const { routeColors } = await import(pathToFileURL(join(root, 'src/lib/data/holiday-traffic.js')).href);
  /** @type {[string, string][]} */
  const routes = Object.entries(routeColors).map(([k, v]) => [k, String(v).toLowerCase()]);
  const pairs = [];
  for (let i = 0; i < routes.length; i++) {
    for (let j = i + 1; j < routes.length; j++) {
      pairs.push({ a: routes[i], b: routes[j], d: deltaE(routes[i][1], routes[j][1]) });
    }
  }
  pairs.sort((x, y) => x.d - y.d);
  // Pairs named in the port specification for the contributor, then any other close pair.
  const named = [
    ['34', '35'],
    ['304', '347']
  ];
  const isNamed = (/** @type {typeof pairs[number]} */ p) =>
    named.some(([x, y]) => (p.a[0] === x && p.b[0] === y) || (p.a[0] === y && p.b[0] === x));
  const show = pairs.filter((p) => p.d < 10 || isNamed(p));
  console.log('\nHoliday traffic route colors that are hard to tell apart (CIEDE2000 under 10, and the pairs the spec names):');
  for (const p of show) {
    console.log(`info routes ${p.a[0]} ${p.a[1]} and ${p.b[0]} ${p.b[1]}: difference ${p.d.toFixed(1)}${p.d < 10 ? ', hard to tell apart' : ''}`);
  }
}

console.log(`\n${measured} pairings measured, ${failures} failed.`);
process.exitCode = failures ? 1 : 0;
