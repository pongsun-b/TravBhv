/**
 * Text rules on the built pages, without a browser.
 *
 * Scans every .html file under build/, leaving out code, pre, svg, script and style, and fails on:
 *
 *   - an em dash, an en dash, a spaced double hyphen or a spaced hyphen used as a dash, in text or
 *     in the alt, title, aria-label and placeholder attributes;
 *   - a heading, button, label, legend, table heading, term (dt) or navigation link whose text ends
 *     in a period. Abbreviations such as "et al." and an ellipsis are allowed, and so is the label
 *     of a checkbox, whether it holds the box or names it with `for`, because a consent statement
 *     is a sentence.
 *
 *   npm run build && node scripts/check-text.mjs
 *
 * Exits with code 1 when anything fails.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const build = join(root, 'build');

if (!existsSync(join(build, 'index.html'))) {
  console.log('FAIL build/index.html not found: run npm run build first.');
  process.exit(1);
}

/** @param {string} dir @returns {string[]} */
function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = join(dir, d.name);
    if (d.isDirectory()) return htmlFiles(p);
    return d.name.endsWith('.html') ? [p] : [];
  });
}

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
const SKIP = new Set(['code', 'pre', 'svg', 'script', 'style']);
const READ_ATTRS = ['alt', 'title', 'aria-label', 'placeholder'];

const ENTITIES = /** @type {Record<string, string>} */ ({
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', mdash: '\u2014', ndash: '\u2013',
  hellip: '\u2026', middot: '\u00b7', period: '.', minus: '\u2212', hyphen: '\u2010', dash: '\u2010'
});
/** @param {string} s */
const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)));
    return ENTITIES[e.toLowerCase()] ?? m;
  });

/** @param {string} s */
function dashes(s) {
  const found = [];
  if (s.includes('\u2014')) found.push('em dash');
  if (s.includes('\u2013')) found.push('en dash');
  if (/(^|\s)--(\s|$)/.test(s)) found.push('spaced double hyphen');
  if (/\s-\s/.test(s)) found.push('spaced hyphen used as a dash');
  return found;
}

/** Abbreviations that keep their period at the end of a label. */
const ABBREVIATION = /\b(et al|Inc|Ltd|Co|Jr|Sr|Dr|Prof|St|vs|approx)\.$/;

/** @param {string} text */
const endsInPeriod = (text) => /\.$/.test(text) && !/\.\.\.$/.test(text) && !ABBREVIATION.test(text);

/** @param {string} attrs */
function parseAttrs(attrs) {
  /** @type {Record<string, string>} */
  const out = {};
  const re = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m;
  while ((m = re.exec(attrs))) out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '');
  return out;
}

/**
 * @typedef {{ name: string, attrs: Record<string, string>, skip: boolean, rule: string, text: string, checkbox: boolean }} Open
 */

/** Which rule-20 kind an element is, if any. @param {string} name @param {Record<string,string>} attrs @param {Open[]} stack */
function kindOf(name, attrs, stack) {
  if (/^h[1-6]$/.test(name)) return 'heading';
  if (name === 'button' || attrs.role === 'button') return 'button';
  if (name === 'a' && /(^|\s)btn(\s|$)/.test(attrs.class ?? '')) return 'button';
  if (name === 'a' && stack.some((e) => e.name === 'nav')) return 'navigation link';
  if (name === 'label') return 'label';
  if (name === 'legend') return 'legend';
  if (name === 'th') return 'table heading';
  if (name === 'dt') return 'term';
  return '';
}

const failures = [];
let scanned = 0;

for (const file of htmlFiles(build)) {
  scanned++;
  const where = relative(root, file).replace(/\\/g, '/');
  const html = readFileSync(file, 'utf8');
  /* A label can also name its checkbox with `for` instead of holding it. */
  const checkboxIds = new Set();
  for (const [tag] of html.matchAll(/<input\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const a = parseAttrs(tag.slice(6, -1));
    if (/^checkbox$/i.test(a.type ?? '') && a.id) checkboxIds.add(a.id);
  }
  /** @type {Open[]} */
  const stack = [];
  const skipping = () => stack.some((e) => e.skip);
  const path = () => stack.slice(-3).map((e) => e.name + (e.attrs.class ? '.' + e.attrs.class.split(/\s+/)[0] : '')).join(' > ');

  /** @param {string} raw */
  const onText = (raw) => {
    if (skipping()) return;
    const text = decode(raw);
    const found = dashes(text);
    if (found.length) failures.push(`${where}: ${found.join(', ')} in "${text.trim().replace(/\s+/g, ' ').slice(0, 80)}" (${path()})`);
    for (const e of stack) if (e.rule) e.text += text;
  };

  /** @param {string} name */
  const close = (name) => {
    const at = stack.map((e) => e.name).lastIndexOf(name);
    if (at === -1) return;
    for (const e of stack.splice(at)) {
      if (!e.rule || (e.rule === 'label' && e.checkbox)) continue;
      const text = e.text.replace(/\s+/g, ' ').trim();
      if (endsInPeriod(text)) failures.push(`${where}: ${e.rule} ends in a period: "${text.slice(-80)}"`);
    }
  };

  const re = /<!--[\s\S]*?-->|<![^>]*>|<\/([a-zA-Z][\w-]*)\s*>|<([a-zA-Z][\w-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|[^<]+|</g;
  let m;
  while ((m = re.exec(html))) {
    const [token, closing, opening, attrText] = m;
    if (token.startsWith('<!')) continue;
    if (closing) {
      close(closing.toLowerCase());
      continue;
    }
    if (!opening) {
      onText(token);
      continue;
    }
    const name = opening.toLowerCase();
    const attrs = parseAttrs(attrText ?? '');
    if (!skipping() && !SKIP.has(name)) {
      for (const a of READ_ATTRS) {
        const found = a in attrs ? dashes(attrs[a]) : [];
        if (found.length) failures.push(`${where}: ${found.join(', ')} in ${a}="${attrs[a].slice(0, 80)}" on <${name}>`);
      }
    }
    if (name === 'input' && /^checkbox$/i.test(attrs.type ?? '')) {
      for (const e of stack) if (e.name === 'label') e.checkbox = true;
    }
    if (VOID.has(name) || /\/\s*$/.test(attrText ?? '')) continue;
    /** @type {Open} */
    const el = { name, attrs, skip: SKIP.has(name), rule: kindOf(name, attrs, stack), text: '', checkbox: name === 'label' && checkboxIds.has(attrs.for) };
    stack.push(el);
    if (RAW.has(name)) {
      const end = html.toLowerCase().indexOf('</' + name, re.lastIndex);
      const stop = end === -1 ? html.length : end;
      onText(html.slice(re.lastIndex, stop));
      re.lastIndex = stop;
    }
  }
}

for (const f of failures) console.log('FAIL ' + f);
console.log(`\n${scanned} built pages scanned, ${failures.length} problems.`);
process.exitCode = failures.length ? 1 : 0;
