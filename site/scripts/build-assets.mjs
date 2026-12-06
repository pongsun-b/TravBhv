/**
 * Renders the TBRG asset pack: PNGs, the favicon set, the web manifest and the social cards.
 *
 *   node scripts/build-assets.mjs
 *
 * Needs no browser. SVGs are rendered with resvg, the .ico is packed with png-to-ico, and the
 * social card text is outlined with opentype.js from IBM Plex Sans (SIL OFL 1.1), because resvg
 * reads only TTF and OTF fonts and opentype.js reads WOFF but not WOFF2.
 *
 * Reads brand/svg/ (written by build-brand.mjs) and design-tokens.json. Writes into brand/ and
 * copies the files the site serves straight into static/.
 */
import { Resvg } from '@resvg/resvg-js';
import pngToIco from 'png-to-ico';
import opentype from 'opentype.js';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const brand = join(root, 'brand');
const staticDir = join(root, 'static');

for (const d of ['png', 'favicon', 'social']) mkdirSync(join(brand, d), { recursive: true });
mkdirSync(join(staticDir, 'media'), { recursive: true });

/* ------------------------------------------------------------ colours ---- */

const tokens = JSON.parse(readFileSync(join(root, 'design-tokens.json'), 'utf8'));
const MAROON = tokens.light['--accent'];
const CHARCOAL = tokens.light['--text'];
const LIGHT = tokens.light['--bg'];
const LIGHT_SECONDARY = tokens.light['--text-2'];
const DARK_GROUND = tokens.dark['--bg'];
const DARK_MARK = tokens.dark['--accent'];
const DARK_TEXT = tokens.dark['--text'];
const DARK_SECONDARY = tokens.dark['--text-2'];

/* ------------------------------------------------------------ helpers ---- */

const svg = (f) => readFileSync(join(brand, 'svg', f), 'utf8');

/** Sets the size of the root <svg>, replacing any width and height it already has. */
function sized(markup, w, h) {
  return markup.replace(/<svg\b([^>]*)>/, (_, attrs) => {
    const rest = attrs.replace(/\s(width|height)="[^"]*"/g, '');
    return `<svg width="${w}" height="${h}"${rest}>`;
  });
}

/** resvg draws currentColor in black, so every colour is set before rendering. */
function recolour(markup, from, to) {
  return markup.replace(new RegExp(from.replace(/[.*+?^${}()|[\]\\#]/g, '\\$&'), 'gi'), to);
}

function render(markup, { background } = {}) {
  const opts = { font: { loadSystemFonts: false } };
  if (background) opts.background = background;
  return new Resvg(markup, opts).render().asPng();
}

function save(file, data) {
  writeFileSync(file, data);
  console.log('  ' + relative(root, file).replace(/\\/g, '/'));
}

/* ---------------------------------------------------------------- PNGs ---- */

console.log('Rendering PNG assets:');

const mark = svg('tbrg-mark.svg');
const markMono = svg('tbrg-mark-mono.svg');
const lockH = svg('tbrg-lockup-horizontal.svg');
const lockHTwo = recolour(lockH, 'currentColor', CHARCOAL);
const lockHWhite = recolour(recolour(lockH, 'currentColor', LIGHT), MAROON, LIGHT);
const lockStack = svg('tbrg-lockup-stacked.svg');
const lockStackTwo = recolour(lockStack, 'currentColor', CHARCOAL);
const lockStackWhite = recolour(recolour(lockStack, 'currentColor', LIGHT), MAROON, LIGHT);
const wordmarkInk = recolour(svg('tbrg-wordmark.svg'), 'currentColor', CHARCOAL);
const tile = svg('tbrg-tile.svg');

const viewBox = (markup) => markup.match(/viewBox="([^"]+)"/)[1].split(/[\s,]+/).map(Number);

/* Marks */
for (const size of [256, 512, 1024]) {
  save(join(brand, 'png', `tbrg-mark-${size}.png`), render(sized(mark, size, size)));
}
save(join(brand, 'png', 'tbrg-mark-white-512.png'), render(sized(recolour(markMono, 'currentColor', LIGHT), 512, 512)));
save(join(brand, 'png', 'tbrg-mark-ink-512.png'), render(sized(recolour(markMono, 'currentColor', CHARCOAL), 512, 512)));

/* Lockups */
save(join(brand, 'png', 'tbrg-lockup-horizontal-1200.png'), render(sized(lockHTwo, 1200, 372)));
save(join(brand, 'png', 'tbrg-lockup-horizontal-2400.png'), render(sized(lockHTwo, 2400, 744)));
save(join(brand, 'png', 'tbrg-lockup-horizontal-white-1200.png'), render(sized(lockHWhite, 1200, 372)));
const [, , stackW, stackH] = viewBox(lockStack);
const stackPx = Math.round((800 * stackH) / stackW);
save(join(brand, 'png', 'tbrg-lockup-stacked-800.png'), render(sized(lockStackTwo, 800, stackPx)));
save(join(brand, 'png', 'tbrg-lockup-stacked-white-800.png'), render(sized(lockStackWhite, 800, stackPx)));
save(join(brand, 'png', 'tbrg-wordmark-1200.png'), render(sized(wordmarkInk, 1200, 420)));

/* ------------------------------------------------------------ favicons ---- */

console.log('Rendering favicon set:');

const icons = {};
for (const [size, name] of [
  [16, 'favicon-16.png'],
  [32, 'favicon-32.png'],
  [48, 'favicon-48.png'],
  [180, 'apple-touch-icon-180.png'],
  [192, 'android-chrome-192.png'],
  [512, 'android-chrome-512.png']
]) {
  /* The tile fills the whole square; the maroon background also keeps every edge pixel solid. */
  icons[name] = render(sized(tile, size, size), { background: MAROON });
  save(join(brand, 'favicon', name), icons[name]);
  save(join(staticDir, name), icons[name]);
}

const ico = await pngToIco([icons['favicon-16.png'], icons['favicon-32.png'], icons['favicon-48.png']]);
save(join(brand, 'favicon', 'favicon.ico'), ico);
save(join(staticDir, 'favicon.ico'), ico);
save(join(brand, 'favicon', 'favicon.svg'), tile);
save(join(staticDir, 'favicon.svg'), tile);

const manifest =
  JSON.stringify(
    {
      name: 'TBRG',
      short_name: 'TBRG',
      description: 'Travel Behavior Research Group',
      theme_color: LIGHT,
      background_color: LIGHT,
      display: 'standalone',
      icons: [
        { src: 'android-chrome-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'android-chrome-512.png', sizes: '512x512', type: 'image/png' }
      ]
    },
    null,
    2
  ) + '\n';
save(join(brand, 'favicon', 'site.webmanifest'), manifest);
save(join(staticDir, 'site.webmanifest'), manifest);

/* -------------------------------------------------------- social cards ---- */

console.log('Rendering social cards:');

function loadFont(file) {
  const buf = readFileSync(join(root, 'node_modules/@fontsource/ibm-plex-sans/files', file));
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
}
const semibold = loadFont('ibm-plex-sans-latin-600-normal.woff');
const regular = loadFont('ibm-plex-sans-latin-400-normal.woff');

/** One line of text as a filled path, with the font's kerning and no tracking. */
const line = (font, text, x, baselineY, size, fill) =>
  `<path fill="${fill}" d="${font.getPath(text, x, baselineY, size, { kerning: true }).toPathData(2)}"/>`;

/* Home page heading (claude.json home-002) on two lines, then the group's department. */
const HEADLINE = ['Travel behavior research', 'for Bangkok'];
const AFFILIATION = 'Department of Civil Engineering, Chulalongkorn University';

const [, , lockW, lockHgt] = viewBox(lockH);
const LOCK_H = 52;
const LOCK_W = (LOCK_H * lockW) / lockHgt;

function card({ ground, markColour, textColour, secondary }) {
  const lockup = recolour(recolour(lockH, 'currentColor', textColour), MAROON, markColour)
    .replace(/<svg\b([^>]*)>/, (_, attrs) => {
      const rest = attrs.replace(/\s(xmlns|width|height|x|y)="[^"]*"/g, '');
      return `<svg x="72" y="60" width="${LOCK_W.toFixed(2)}" height="${LOCK_H}"${rest}>`;
    });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${ground}"/>
  ${lockup}
  ${line(semibold, HEADLINE[0], 72, 430, 64, textColour)}
  ${line(semibold, HEADLINE[1], 72, 500, 64, textColour)}
  ${line(regular, AFFILIATION, 72, 556, 28, secondary)}
</svg>`;
}

const ogLight = render(card({ ground: LIGHT, markColour: MAROON, textColour: CHARCOAL, secondary: LIGHT_SECONDARY }));
const ogDark = render(card({ ground: DARK_GROUND, markColour: DARK_MARK, textColour: DARK_TEXT, secondary: DARK_SECONDARY }));
save(join(brand, 'social', 'og-image.png'), ogLight);
save(join(brand, 'social', 'og-image-dark.png'), ogDark);
save(join(staticDir, 'media', 'og-image.png'), ogLight);
save(join(staticDir, 'media', 'og-image-dark.png'), ogDark);

console.log('\nAsset pack complete.');
