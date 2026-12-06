/*
 * Placeholder data for the holiday-traffic national map, until the project team
 * shares the real PER station list and DOH road-section shapes.
 *
 *   node scripts/build-holiday-mock.mjs <border-geojson> <overpass-json>...
 *
 * Input: Thailand's border (e.g. Natural Earth admin-0, ADM0_A3 = THA), and
 * Overpass JSON of motorway/trunk/primary ways with a `ref` (`out tags geom`),
 * which may be fetched by bounding box: ways outside the border are dropped.
 * Output, in static/geo/holiday/:
 *   road-sections.geojson  OSM highways cut into ~3,044 sections. Real road
 *                          shapes; section ids, chainage and volumes are made up.
 *   per-stations.geojson   331 stations: the 9 reference stations from the deck,
 *                          plus mock stations on the roads with made-up online
 *                          rates. Groups are 16 spatial clusters.
 * Replace both files with the real exports, keeping the same properties.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stations as referenceStations } from '../src/lib/data/holiday-traffic.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(here, '..', 'static', 'geo', 'holiday');
const [borderFile, ...inputs] = process.argv.slice(2);
if (!inputs.length) {
  console.error('usage: node scripts/build-holiday-mock.mjs <border-geojson> <overpass-json>...');
  process.exit(1);
}

/* Polygons of the border, as lists of rings, for a point-in-polygon test. */
const border = JSON.parse(fs.readFileSync(borderFile, 'utf8')).features.flatMap((f) =>
  f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates
);
function inRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const inThailand = (p) => border.some((poly) => inRing(p, poly[0]) && !poly.slice(1).some((h) => inRing(p, h)));

const SECTIONS = 3044;
const STATIONS = 331;
const GROUPS = 16;
const YEARS = [2021, 2022, 2023, 2024, 2025];
const BANGKOK = [100.52, 13.75];

/* Seeded, so a rebuild gives the same files. */
let seed = 20250518;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const gauss = () => Math.sqrt(-2 * Math.log(rand() || 1e-9)) * Math.cos(2 * Math.PI * rand());

const R = 6371;
function distKm([x1, y1], [x2, y2]) {
  const dLat = ((y2 - y1) * Math.PI) / 180;
  const dLon = ((x2 - x1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((y1 * Math.PI) / 180) * Math.cos((y2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/* ------------------------------------------------------------- read ways */

const ways = new Map();
for (const file of inputs) {
  for (const e of JSON.parse(fs.readFileSync(file, 'utf8')).elements) {
    if (e.type !== 'way' || !e.geometry || ways.has(e.id)) continue;
    const ref = String(e.tags.ref ?? '').split(';')[0].trim();
    if (!/^\d{1,4}$/.test(ref)) continue;
    const line = e.geometry.map((p) => [p.lon, p.lat]);
    if (!inThailand(line[Math.floor(line.length / 2)])) continue;
    // Dual carriageways come as two one-way ways; keep the one heading roughly north or east.
    if (e.tags.oneway === 'yes') {
      const [a, b] = [line[0], line[line.length - 1]];
      if (b[0] - a[0] + (b[1] - a[1]) < 0) continue;
    }
    ways.set(e.id, { ref: String(Number(ref)), name: e.tags.name ?? '', line });
  }
}

/* Chain each route's ways end to end, so sections follow the road. */
const key = ([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`;
const chains = [];
const byRef = Map.groupBy([...ways.values()], (w) => w.ref);
for (const [ref, list] of byRef) {
  const ends = new Map();
  for (const w of list) {
    for (const k of [key(w.line[0]), key(w.line[w.line.length - 1])]) {
      if (!ends.has(k)) ends.set(k, []);
      ends.get(k).push(w);
    }
  }
  const used = new Set();
  for (const start of list) {
    if (used.has(start)) continue;
    used.add(start);
    let line = [...start.line];
    const names = [start.name];
    for (const forward of [true, false]) {
      for (;;) {
        const tip = forward ? line[line.length - 1] : line[0];
        const next = (ends.get(key(tip)) ?? []).find((w) => !used.has(w));
        if (!next) break;
        used.add(next);
        names.push(next.name);
        let seg = key(next.line[0]) === key(tip) ? next.line : [...next.line].reverse();
        if (!forward) seg = [...seg].reverse();
        line = forward ? line.concat(seg.slice(1)) : seg.slice(0, -1).concat(line);
      }
    }
    const name = names.filter(Boolean).sort((a, b) => names.filter((n) => n === b).length - names.filter((n) => n === a).length)[0] ?? '';
    chains.push({ ref, name, line });
  }
}

/* ------------------------------------------------------ cut into sections */

const lengthOf = (line) => line.slice(1).reduce((s, p, i) => s + distKm(line[i], p), 0);
const total = chains.reduce((s, c) => s + lengthOf(c.line), 0);
/* Every chain gets at least one section, so search for the length that lands on SECTIONS. */
const chainLengths = chains.map((c) => lengthOf(c.line)).filter((l) => l >= 0.3);
const countFor = (t) => chainLengths.reduce((s, l) => s + Math.max(1, Math.round(l / t)), 0);
let [lo, hi] = [0.1, 1000];
for (let i = 0; i < 60; i++) {
  const mid = (lo + hi) / 2;
  if (countFor(mid) > SECTIONS) lo = mid;
  else hi = mid;
}
const target = hi;

function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  let idx = 0;
  let max = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const d = Math.abs(dy * x - dx * y + b[0] * a[1] - b[1] * a[0]) / (Math.hypot(dx, dy) || 1e-12);
    if (d > max) {
      max = d;
      idx = i;
    }
  }
  if (max <= tol) return [a, b];
  return simplify(pts.slice(0, idx + 1), tol).slice(0, -1).concat(simplify(pts.slice(idx), tol));
}

const round = (p) => [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5];
const clsOf = (ref) => (ref < 100 ? 1 : ref < 1000 ? 2 : ref < 4000 ? 3 : 4);

const sections = [];
const chainage = new Map();
for (const c of chains) {
  const len = lengthOf(c.line);
  if (len < 0.3) continue;
  const pieces = Math.max(1, Math.round(len / target));
  const step = len / pieces;
  let piece = [c.line[0]];
  let acc = 0;
  let n = 0;
  const flush = () => {
    const km0 = chainage.get(c.ref) ?? 0;
    const lk = lengthOf(piece);
    chainage.set(c.ref, km0 + lk);
    sections.push({ ref: c.ref, name: c.name, line: simplify(piece, 0.0008).map(round), km0, km1: km0 + lk, len: lk });
    n++;
  };
  for (let i = 1; i < c.line.length; i++) {
    piece.push(c.line[i]);
    acc += distKm(c.line[i - 1], c.line[i]);
    if (acc >= step && n < pieces - 1) {
      flush();
      piece = [c.line[i]];
      acc = 0;
    }
  }
  if (piece.length > 1) flush();
}

/* --------------------------------------------------------------- stations */

const midpoint = (line) => line[Math.floor(line.length / 2)];
const weightOf = (s) => [0, 5, 2.5, 1, 0.6][clsOf(Number(s.ref))] * s.len;
const totalW = sections.reduce((a, s) => a + weightOf(s), 0);
function pickSection() {
  let r = rand() * totalW;
  for (const s of sections) if ((r -= weightOf(s)) <= 0) return s;
  return sections[sections.length - 1];
}

const stationPts = referenceStations.map((s) => ({ ref: s, p: [s.lon, s.lat], route: s.route }));
while (stationPts.length < STATIONS) {
  const s = pickSection();
  const p = midpoint(s.line);
  if (stationPts.some((o) => distKm(o.p, p) < 4)) continue;
  stationPts.push({ p, route: s.ref });
}

/* Sixteen sections of the country: k-means on station positions, numbered north to south. */
let cents = Array.from({ length: GROUPS }, (_, i) => stationPts[Math.floor((i * stationPts.length) / GROUPS)].p);
for (let it = 0; it < 40; it++) {
  const sums = cents.map(() => [0, 0, 0]);
  for (const s of stationPts) {
    const g = cents.reduce((bi, c, i) => (distKm(s.p, c) < distKm(s.p, cents[bi]) ? i : bi), 0);
    sums[g][0] += s.p[0];
    sums[g][1] += s.p[1];
    sums[g][2]++;
  }
  cents = sums.map((s, i) => (s[2] ? [s[0] / s[2], s[1] / s[2]] : cents[i]));
}
const order = cents.map((c, i) => ({ c, i })).sort((a, b) => b.c[1] - a.c[1]).map((x) => x.i);
const groupOf = (p) => order.indexOf(cents.reduce((bi, c, i) => (distKm(p, c) < distKm(p, cents[bi]) ? i : bi), 0)) + 1;

/* Online-rate bands in the proportions the deck reports (slide 29). */
const bandPool = [
  ...Array(40).fill([80, 100]),
  ...Array(69).fill([50, 80]),
  ...Array(77).fill([25, 50]),
  ...Array(58).fill([10, 25]),
  ...Array(83).fill([0, 10]),
  ...Array(4).fill(null)
].sort(() => rand() - 0.5);

const clamp = (v) => Math.round(Math.min(100, Math.max(0, v)) * 100) / 100;
const counters = new Map();
const stationFeatures = stationPts.map((s, i) => {
  const group = s.ref ? Number(s.ref.id.split('-')[1]) : groupOf(s.p);
  let id = s.ref?.id;
  if (!id) {
    const n = (counters.get(group) ?? 100) + 1;
    counters.set(group, n);
    id = `PER-${group}-${String(n).padStart(3, '0')}`;
  }
  const online = {};
  const band = s.ref ? [s.ref.online, s.ref.online] : bandPool[i % bandPool.length];
  for (const y of YEARS) {
    if (!band) {
      online[y] = [null, null];
      continue;
    }
    const base = s.ref ? s.ref.online : band[0] + rand() * (band[1] - band[0]);
    online[y] = [clamp(base + gauss() * (s.ref ? 1 : 4)), clamp(base + gauss() * (s.ref ? 1 : 4))];
  }
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: round(s.p) },
    properties: { id, group, route: s.route, reference: Boolean(s.ref), online }
  };
});

/* ---------------------------------------------------------------- write */

const sectionFeatures = sections.map((s, i) => {
  const cls = clsOf(Number(s.ref));
  const near = Math.max(0.25, 1.6 - distKm(midpoint(s.line), BANGKOK) / 250);
  const mean = [0, 38000, 14000, 5000, 2000][cls] * near;
  const volume = Math.max(300, Math.round((mean * Math.exp(gauss() * 0.45)) / 10) * 10);
  return {
    type: 'Feature',
    geometry: { type: 'LineString', coordinates: s.line },
    properties: {
      id: `S${String(i + 1).padStart(4, '0')}`,
      route: s.ref,
      cls,
      name: s.name || `Route ${s.ref}`,
      km_from: Math.round(s.km0 * 1000) / 1000,
      km_to: Math.round(s.km1 * 1000) / 1000,
      length_km: Math.round(s.len * 1000) / 1000,
      group: groupOf(midpoint(s.line)),
      volume
    }
  };
});

const note =
  'MOCK placeholder for the TBRG holiday-traffic page. Road shapes from OpenStreetMap (ODbL); everything else is made up. Replace with the project export.';
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  path.join(outDir, 'road-sections.geojson'),
  JSON.stringify({ type: 'FeatureCollection', mock: true, note, features: sectionFeatures })
);
fs.writeFileSync(
  path.join(outDir, 'per-stations.geojson'),
  JSON.stringify({ type: 'FeatureCollection', mock: true, note, features: stationFeatures })
);
console.log(
  `${ways.size} ways, ${chains.length} chains, ${Math.round(total)} km -> ${sectionFeatures.length} sections, ${stationFeatures.length} stations in ${GROUPS} groups`
);
