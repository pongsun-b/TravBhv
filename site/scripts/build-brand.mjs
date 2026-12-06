/**
 * Builds the TBRG identity SVGs and the shared module src/lib/brand-paths.js.
 *
 * The wordmark and monogram outlines are frozen in scripts/brand-outlines.json, so this script
 * loads no font. The mark is pure geometry. Colours come from design-tokens.json, which
 * `npm run tokens` writes from src/lib/tokens.css. Every SVG passes through svgo.
 *
 *   node scripts/build-brand.mjs
 *
 * Writes into brand/svg/ and src/lib/brand-paths.js.
 */
import { optimize } from 'svgo';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const outDir = join(root, 'brand/svg');
mkdirSync(outDir, { recursive: true });

/* ------------------------------------------------------------ inputs ---- */

const outlines = JSON.parse(readFileSync(join(here, 'brand-outlines.json'), 'utf8'));
const tokens = JSON.parse(readFileSync(join(root, 'design-tokens.json'), 'utf8'));

/* Maroon mark, light ground and the light text colour of the tile, from the light theme. */
const MAROON = tokens.light['--accent'];
const LIGHT = tokens.light['--bg'];

const WORD = { d: outlines.wordmark.d, box: outlines.wordmark.box, width: outlines.wordmark.advance };
const MONO = { d: outlines.monogram.d, box: outlines.monogram.box };

/* ---------------------------------------------------------------- mark ---- */
/* A node on a ring: a closed circular route with one stop, the ring opened
   just enough that the node never merges with the stroke at favicon sizes.
   A slight down-left optical shift counterweights the node in the upper-right.
   Two weights: the display mark, and a heavier cut for 16 to 24 px. */

/* Display cut: 80 degree opening, node sits with clear air on both sides. */
const MARK_BIG = `
    <g transform="translate(-0.25 0.25)">
      <path d="M19.39 11.61A7.4 7.4 0 1 1 12.39 4.61" fill="none" stroke-width="2.9" stroke-linecap="butt" />
      <circle cx="17.23" cy="6.77" r="2.95" stroke="none" />
    </g>`;

/* Small cut for 24 to 32 px: heavier stroke, wider opening, larger node. */
const MARK_SMALL = `
    <g transform="translate(-0.25 0.25)">
      <path d="M19.37 12.65A7.4 7.4 0 1 1 11.36 4.63" fill="none" stroke-width="3.6" stroke-linecap="butt" />
      <circle cx="17.23" cy="6.77" r="3.5" stroke="none" />
    </g>`;

const markSvg = (body, colour, size = 24) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" role="img" aria-label="TBRG mark">
  <g stroke="${colour}" stroke-linecap="round" stroke-linejoin="round" fill="${colour}">${body}
  </g>
</svg>
`;

/* 16 to 20 px form: the monogram on a square maroon tile with no rounding. */
const tileSvg = (size = 32) => {
  const capH = MONO.box.y2 - MONO.box.y1;
  const target = 22.5;
  const scale = target / capH;
  const x = (32 - (MONO.box.x2 - MONO.box.x1) * scale) / 2 - MONO.box.x1 * scale;
  /* A triangular letter needs optical, not geometric, vertical centring. */
  const y = (32 - capH * scale) / 2 - MONO.box.y1 * scale - 0.5;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="${size}" height="${size}" role="img" aria-label="TBRG">
  <rect width="32" height="32" fill="${MAROON}"/>
  <g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${scale.toFixed(4)})">
    <path fill="${LIGHT}" d="${MONO.d}"/>
  </g>
</svg>
`;
};

/* -------------------------------------------------------------- files ---- */

const SVGO = {
  multipass: true,
  plugins: [{ name: 'preset-default', params: { overrides: { removeUnknownsAndDefaults: { keepRoleAttr: true } } } }]
};

function write(name, svg) {
  writeFileSync(join(outDir, name), optimize(svg, SVGO).data + '\n');
  console.log('  brand/svg/' + name);
}

console.log('Writing identity SVG assets:');

write('tbrg-mark.svg', markSvg(MARK_BIG, MAROON));
write('tbrg-mark-small.svg', markSvg(MARK_SMALL, MAROON));
write('tbrg-mark-mono.svg', markSvg(MARK_BIG, 'currentColor'));

const monoVb = `${(MONO.box.x1 - 4).toFixed(2)} ${(MONO.box.y1 - 4).toFixed(2)} ${(MONO.box.x2 - MONO.box.x1 + 8).toFixed(2)} ${(
  MONO.box.y2 -
  MONO.box.y1 +
  8
).toFixed(2)}`;
write(
  'tbrg-monogram.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${monoVb}" role="img" aria-label="TBRG monogram">
  <path fill="currentColor" d="${MONO.d}"/>
</svg>
`
);
write('tbrg-tile.svg', tileSvg());

/* Wordmark only. */
const pad = 6;
const wordVb = `${(WORD.box.x1 - pad).toFixed(2)} ${(WORD.box.y1 - pad).toFixed(2)} ${(WORD.box.x2 - WORD.box.x1 + pad * 2).toFixed(2)} ${(
  WORD.box.y2 -
  WORD.box.y1 +
  pad * 2
).toFixed(2)}`;
write(
  'tbrg-wordmark.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${wordVb}" role="img" aria-label="TBRG">
  <path fill="currentColor" d="${WORD.d}"/>
</svg>
`
);

/* Horizontal lockup: maroon mark, then the wordmark in currentColor. */
const capH = WORD.box.y2 - WORD.box.y1;
/* Drawn diameter of the mark is 0.74 of its 24-unit box, so a 1.22 box
   height lands the ring just under the cap height of the wordmark. */
const markH = capH * 1.22;
const gap = markH * 0.16;
const totalW = markH + gap + WORD.width;
const lockupH = Math.max(markH, capH);
const wmX = markH + gap;
const wmY = (lockupH - capH) / 2 - WORD.box.y1;

write(
  'tbrg-lockup-horizontal.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${(totalW + 8).toFixed(2)} ${(lockupH + 8).toFixed(2)}" role="img" aria-label="TBRG">
  <g transform="translate(4 4)">
    <g transform="translate(0 ${((lockupH - markH) / 2).toFixed(2)}) scale(${(markH / 24).toFixed(4)})" stroke="${MAROON}" stroke-linecap="round" stroke-linejoin="round" fill="${MAROON}">${MARK_BIG}
    </g>
    <g transform="translate(${wmX.toFixed(2)} ${wmY.toFixed(2)})">
      <path fill="currentColor" d="${WORD.d}"/>
    </g>
  </g>
</svg>
`
);

/* Stacked lockup: maroon mark above the wordmark. */
const stackMarkH = capH * 1.34;
const stackGap = 8;
const stackW = Math.max(stackMarkH, WORD.width);
write(
  'tbrg-lockup-stacked.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${(stackW + 8).toFixed(2)} ${(stackMarkH + stackGap + capH + 8).toFixed(2)}" role="img" aria-label="TBRG">
  <g transform="translate(4 4)">
    <g transform="scale(${(stackMarkH / 24).toFixed(4)})" stroke="${MAROON}" stroke-linecap="round" stroke-linejoin="round" fill="${MAROON}">${MARK_BIG}
    </g>
    <g transform="translate(0 ${(stackMarkH + stackGap - WORD.box.y1).toFixed(2)})">
      <path fill="currentColor" d="${WORD.d}"/>
    </g>
  </g>
</svg>
`
);

writeFileSync(
  join(outDir, '_mark-pathdata.json'),
  JSON.stringify({ display: MARK_BIG.trim(), small: MARK_SMALL.trim(), accent: MAROON }, null, 2) + '\n'
);
console.log('  brand/svg/_mark-pathdata.json');

/* ------------------------------------------------- shared brand module ---- */

const module = `/* Generated by scripts/build-brand.mjs. Do not edit by hand.
   The site and the exported asset pack render from these exact paths. */

export const ACCENT = '${MAROON}';

export const mark = {
  viewBox: '0 0 24 24',
  paths:
    ${JSON.stringify(MARK_BIG.trim())}
};

export const markSmall = {
  viewBox: '0 0 24 24',
  paths:
    ${JSON.stringify(MARK_SMALL.trim())}
};

export const wordmark = {
  viewBox: '${wordVb}',
  d: ${JSON.stringify(WORD.d)}
};

export const monogram = {
  viewBox: '${monoVb}',
  d: ${JSON.stringify(MONO.d)}
};

export const metrics = {
  wordmarkAspect: ${(WORD.width / capH).toFixed(3)},
  capHeight: ${capH.toFixed(2)},
  wordmarkWidth: ${WORD.width.toFixed(2)}
};
`;

writeFileSync(join(root, 'src/lib/brand-paths.js'), module);
console.log('  src/lib/brand-paths.js');

console.log('\nWordmark metrics (font units at size 100):');
console.log('  advance width:', WORD.width.toFixed(2));
console.log('  cap height   :', capH.toFixed(2));
console.log('  aspect ratio :', (WORD.width / capH).toFixed(3));
