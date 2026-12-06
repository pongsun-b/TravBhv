<script>
  /**
   * Walk-access map. Draws the group's published GeoJSON layers on a canvas, with no tile server
   * and no map library, so it works offline. Every colour comes from a custom property in
   * src/lib/tokens.css, so the map follows the theme. Rail lines that the data names are drawn in
   * their own line colour; track without a line name is a thin dark line.
   */
  import { onMount } from 'svelte';
  import { prefersReducedMotion } from 'svelte/motion';
  import { asset } from '$app/paths';
  import Icon from '#lib/components/Icon.svelte';
  import { Add, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Subtract } from '#lib/icons.js';

  /** @typedef {[number, number]} XY projected x and y */
  /** @typedef {Record<string, any>} Props */
  /** @typedef {{ rings: XY[][], props: Props }} Poly */
  /** @typedef {{ pts: XY[], key: string, label: string }} Line */
  /** @typedef {{ p: XY, props: Props }} Pt */
  /** @typedef {{ k: number, tx: number, ty: number }} Transform scale, then offset in CSS pixels */
  /** @typedef {{ features?: { geometry?: { type: string, coordinates: any } | null, properties?: Props | null }[] }} FeatureCollection */
  /** @typedef {'boat' | 'rail' | 'districts' | 'catchments'} Layer */

  const D2R = Math.PI / 180;
  const TAU = Math.PI * 2;
  const PAN = 60;
  /* The hover label is drawn in this face, and a canvas does not redraw when a font arrives. */
  const LABEL_FONT = '500 16px "IBM Plex Sans Variable"';

  // Line names as the rail layer spells them: the colour key and the name in the hover label.
  /** @type {Record<string, [string, string]>} */
  const LINES = {
    'BTS Sukhumvit Line': ['bts-sukhumvit', 'BTS Sukhumvit'],
    'BTS Silom Line': ['bts-silom', 'BTS Silom'],
    'Gold Line': ['gold', 'Gold'],
    'MRT Blue Line': ['mrt-blue', 'MRT Blue'],
    'MRT Purple Line': ['mrt-purple', 'MRT Purple'],
    'MRT Yellow Line': ['mrt-yellow', 'MRT Yellow'],
    'MRT Pink Line': ['mrt-pink', 'MRT Pink'],
    'Pink Line': ['mrt-pink', 'MRT Pink']
  };
  /** @type {[string, string][]} */
  const LINE_KEYS = [
    ['bts-sukhumvit', 'BTS Sukhumvit'],
    ['bts-silom', 'BTS Silom'],
    ['gold', 'Gold'],
    ['mrt-blue', 'MRT Blue'],
    ['mrt-purple', 'MRT Purple'],
    ['mrt-yellow', 'MRT Yellow'],
    ['mrt-pink', 'MRT Pink']
  ];
  /** @type {[number, string][]} */
  const SPEEDS = [
    [3.6, 'Slow'],
    [4, 'Typical'],
    [4.5, 'Brisk']
  ];
  /** @type {[Layer, string][]} */
  const LAYERS = [
    ['boat', 'Boat piers'],
    ['rail', 'Rail lines'],
    ['districts', 'Districts'],
    ['catchments', 'Station walk areas']
  ];
  /** @type {[string, string][]} */
  const BAND_KEYS = [
    ['--band-1', 'under 5 min'],
    ['--band-2', '5 to 10 min'],
    ['--band-3', '10 to 15 min'],
    ['--band-4', 'beyond 15 min']
  ];
  /** @type {[string, string][]} */
  const PRIMAL_KEYS = [
    ['--primal-0', '0'],
    ['--primal-1', '1'],
    ['--primal-2', '2'],
    ['--primal-3', '3'],
    ['--primal-4', '4 or more']
  ];
  /** @type {{ dir: string, label: string, icon: typeof ArrowUp, d: XY }[]} */
  const MOVES = [
    { dir: 'n', label: 'Move north', icon: ArrowUp, d: [0, PAN] },
    { dir: 's', label: 'Move south', icon: ArrowDown, d: [0, -PAN] },
    { dir: 'w', label: 'Move west', icon: ArrowLeft, d: [PAN, 0] },
    { dir: 'e', label: 'Move east', icon: ArrowRight, d: [-PAN, 0] }
  ];
  /** @type {Record<string, string>} */
  const BAND_VAR = { '<5': '--band-1', '5-10': '--band-2', '10-15': '--band-3', '>15': '--band-4' };
  /** @type {Record<string, number>} */
  const BAND_RANK = { '>15': 0, '10-15': 1, '5-10': 2, '<5': 3 };

  /* ------------------------------------------------ state the markup shows ---- */

  /** @type {'loading' | 'ready' | 'error'} */
  let status = $state('loading');
  let errorMsg = $state('');
  /** @type {'walk' | 'stations15'} */
  let view = $state('walk');
  let speed = $state(4);
  /** @type {Record<Layer, boolean>} */
  let layers = $state({ boat: false, rail: true, districts: true, catchments: false });
  let query = $state('');
  let findMsg = $state('');
  /** @type {string[]} */
  let stationNames = $state.raw([]);

  const summary = $derived.by(() => {
    // The count appears once the stations have loaded.
    const n = stationNames.length ? ` ${stationNames.length} stations.` : '';
    return view === 'walk'
      ? `Walk access to urban rail at ${speed} km/h${layers.boat ? ', including boat piers' : ''}. Bands: under 5 minutes, 5 to 10, 10 to 15, and beyond 15.${n}`
      : `Count of urban-rail stations reachable inside a 15 minute walk at 4.0 km/h: none, 1, 2, 3, or 4 or more.${n}`;
  });

  /* ------------------------------------- drawing state, redrawn by hand ---- */

  /** @type {HTMLCanvasElement | null} */
  let canvas = null;
  /** @type {HTMLElement | null} */
  let box = null;
  let size = { w: 960, h: 540 };
  /** @type {Transform} */
  let t = { k: 1, tx: 0, ty: 0 };
  let fitted = false;
  let fitK = 1; // scale of the fitted view; the zoom limits are multiples of it
  let fontReady = false;
  let alive = true;
  /** @type {{ khet: Poly[], rail: Line[], stations: Pt[], feeders: Pt[] } | null} */
  let base = null;
  /** @type {Poly[] | null} */
  let bands = null;
  /** @type {Poly[] | null} */
  let primal = null;
  /** @type {Poly[] | null} */
  let catchments = null;
  /** @type {[number, number, number, number] | null} */
  let bounds = null;
  /** @type {Pt | null} */
  let hover = null;
  /** @type {Pt | null} */
  let selected = null;
  /** @type {{ label: string, x: number, y: number } | null} */
  let hoverLine = null;

  const cache = new Map();
  /** @type {Map<string, Poly[]>} */
  const prepared = new Map();

  /* -------------------------------------------------- the move to a view ---- */

  /* Find and Reset view move the view over 450 ms on cubic-bezier(0.77, 0, 0.175, 1), so the reader
     sees where the new view lies against the old one. Any drag, pinch, wheel turn or button press
     stops the move where it is. The zoom and arrow buttons stay instant, because they are pressed
     many times in a row. With reduced motion the view jumps. */

  /**
   * A CSS cubic-bezier as a function of x, solved by bisection.
   * @param {number} x1
   * @param {number} y1
   * @param {number} x2
   * @param {number} y2
   */
  function cubic(x1, y1, x2, y2) {
    const cx = 3 * x1;
    const bx = 3 * (x2 - x1) - cx;
    const ax = 1 - cx - bx;
    const cy = 3 * y1;
    const by = 3 * (y2 - y1) - cy;
    const ay = 1 - cy - by;
    /** @param {number} u */
    const sx = (u) => ((ax * u + bx) * u + cx) * u;
    /** @param {number} u */
    const sy = (u) => ((ay * u + by) * u + cy) * u;
    /** @param {number} x */
    return (x) => {
      let lo = 0;
      let hi = 1;
      let u = x;
      for (let i = 0; i < 30; i++) {
        if (sx(u) < x) lo = u;
        else hi = u;
        u = (lo + hi) / 2;
      }
      return sy(u);
    };
  }
  const easeInOut = cubic(0.77, 0, 0.175, 1);
  let fly = 0;

  function stopFly() {
    if (fly) cancelAnimationFrame(fly);
    fly = 0;
  }

  /** @param {Transform} to */
  function flyTo(to) {
    stopFly();
    if (prefersReducedMotion.current) {
      t = to;
      draw();
      return;
    }
    const from = t;
    const start = performance.now();
    // The centre of the view moves in a straight line while the scale changes evenly on a log scale.
    const c0 = [(size.w / 2 - from.tx) / from.k, (size.h / 2 - from.ty) / from.k];
    const c1 = [(size.w / 2 - to.tx) / to.k, (size.h / 2 - to.ty) / to.k];
    /** @param {number} now */
    const step = (now) => {
      const p = Math.min(1, (now - start) / 450);
      const e = easeInOut(p);
      const k = from.k * (to.k / from.k) ** e;
      const x = c0[0] + (c1[0] - c0[0]) * e;
      const y = c0[1] + (c1[1] - c0[1]) * e;
      t = p < 1 ? { k, tx: size.w / 2 - x * k, ty: size.h / 2 - y * k } : to;
      draw();
      fly = p < 1 ? requestAnimationFrame(step) : 0;
    };
    fly = requestAnimationFrame(step);
  }

  /* ------------------------------------------------------------ helpers ---- */

  /**
   * @param {number} lon
   * @param {number} lat
   * @returns {XY}
   */
  function project(lon, lat) {
    return [lon, -Math.log(Math.tan(Math.PI / 4 + (lat * D2R) / 2)) / D2R];
  }

  /**
   * @param {string} name a file in static/geo
   * @returns {Promise<FeatureCollection>}
   */
  async function loadJSON(name) {
    if (cache.has(name)) return cache.get(name);
    const file = /** @type {import('$app/types').AssetPath} */ ('geo/' + name);
    const p = fetch(asset(file)).then((r) => {
      if (!r.ok) throw new Error(name + ': HTTP ' + r.status);
      return r.json();
    });
    cache.set(name, p);
    return p;
  }

  /** @param {FeatureCollection} fc */
  function prepPolygons(fc) {
    /** @type {Poly[]} */
    const out = [];
    for (const f of fc.features ?? []) {
      const g = f.geometry;
      if (!g) continue;
      /** @type {number[][][][]} */
      const groups =
        g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
      /** @type {XY[][]} */
      const rings = [];
      for (const poly of groups) {
        for (const ring of poly) {
          const r = ring.map((c) => project(c[0], c[1]));
          if (r.length > 2) rings.push(r);
        }
      }
      if (rings.length) out.push({ rings, props: f.properties ?? {} });
    }
    return out;
  }

  /** @param {FeatureCollection} fc */
  function prepLines(fc) {
    /** @type {Line[]} */
    const out = [];
    for (const f of fc.features ?? []) {
      const g = f.geometry;
      if (!g) continue;
      /** @type {number[][][]} */
      const segs =
        g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      const named = LINES[f.properties?.name];
      for (const seg of segs) {
        const pts = seg.map((c) => project(c[0], c[1]));
        if (pts.length > 1) out.push({ pts, key: named ? named[0] : '', label: named ? named[1] : '' });
      }
    }
    return out;
  }

  /** @param {FeatureCollection} fc */
  function prepPoints(fc) {
    /** @type {Pt[]} */
    const out = [];
    for (const f of fc.features ?? []) {
      if (f.geometry?.type !== 'Point') continue;
      const [lon, lat] = f.geometry.coordinates;
      out.push({ p: project(lon, lat), props: f.properties ?? {} });
    }
    return out;
  }

  /**
   * The opening view frames the rail network; the outer districts are a pan away.
   * @param {Pt[]} points
   * @param {number} pad share of the width and height added on each side
   * @returns {[number, number, number, number]}
   */
  function stationBounds(points, pad) {
    let x1 = Infinity;
    let y1 = Infinity;
    let x2 = -Infinity;
    let y2 = -Infinity;
    for (const { p } of points) {
      if (p[0] < x1) x1 = p[0];
      if (p[1] < y1) y1 = p[1];
      if (p[0] > x2) x2 = p[0];
      if (p[1] > y2) y2 = p[1];
    }
    const dx = (x2 - x1) * pad;
    const dy = (y2 - y1) * pad;
    return [x1 - dx, y1 - dy, x2 + dx, y2 + dy];
  }

  function bandsFile() {
    const tag = String(speed).replace('.', '');
    if (!layers.boat) return 'classes' + (speed === 4 ? '' : '_' + tag) + '.geojson';
    return 'classes_all_' + (speed === 4 ? '40' : tag) + '.geojson';
  }

  function fit() {
    if (!bounds) return;
    const pad = 18;
    const [x1, y1, x2, y2] = bounds;
    const dx = Math.max(x2 - x1, 1e-9);
    const dy = Math.max(y2 - y1, 1e-9);
    const k = Math.min((size.w - pad * 2) / dx, (size.h - pad * 2) / dy);
    fitK = k;
    t = { k, tx: (size.w - dx * k) / 2 - x1 * k, ty: (size.h - dy * k) / 2 - y1 * k };
  }

  /** @param {number} k */
  function clampK(k) {
    return Math.min(80 * fitK, Math.max(0.55 * fitK, k));
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {XY[][]} rings
   */
  function tracePoly(ctx, rings) {
    ctx.beginPath();
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        if (i) ctx.lineTo(ring[i][0], ring[i][1]);
        else ctx.moveTo(ring[i][0], ring[i][1]);
      }
      ctx.closePath();
    }
  }

  /**
   * @param {CanvasRenderingContext2D} ctx
   * @param {XY[]} line
   */
  function traceLine(ctx, line) {
    ctx.beginPath();
    for (let i = 0; i < line.length; i++) {
      if (i) ctx.lineTo(line[i][0], line[i][1]);
      else ctx.moveTo(line[i][0], line[i][1]);
    }
  }

  /* -------------------------------------------------------------- draw ---- */

  function draw() {
    if (!canvas || !fontReady) return;
    const { w, h } = size;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.height = h + 'px';
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const style = getComputedStyle(document.documentElement);
    /** @param {string} name */
    const cssv = (name) => style.getPropertyValue(name).trim();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = cssv('--surface');
    ctx.fillRect(0, 0, w, h);
    if (!base || !bounds) return;
    if (!fitted) {
      fit();
      fitted = true;
    }
    const { k, tx, ty } = t;
    const grow = Math.min(1, Math.max(0, (k / fitK - 1) / 3));
    ctx.save();
    ctx.translate(tx, ty);
    ctx.scale(k, k);

    // Bands are drawn largest first; each nearer band covers the one before it.
    const layer = view === 'walk' ? bands : primal;
    if (layer) {
      for (const f of layer) {
        // The data names the top station-count class '4+', which parseInt reads as 4.
        const v =
          view === 'walk' ? BAND_VAR[f.props.class] : '--primal-' + parseInt(f.props.class, 10);
        const colour = v && cssv(v);
        if (!colour) continue;
        ctx.fillStyle = colour;
        tracePoly(ctx, f.rings);
        // Even-odd, because the layers do not wind their holes consistently.
        ctx.fill('evenodd');
      }
    }
    if (layers.districts) {
      ctx.strokeStyle = cssv('--map-line');
      ctx.lineWidth = 0.8 / k;
      for (const f of base.khet) {
        tracePoly(ctx, f.rings);
        ctx.stroke();
      }
    }
    if (layers.catchments && catchments) {
      ctx.strokeStyle = cssv('--map-catchment');
      ctx.lineWidth = 0.7 / k;
      for (const f of catchments) {
        tracePoly(ctx, f.rings);
        ctx.stroke();
      }
    }
    if (layers.rail) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Track without a line name first, then every named line: a dark edge, then its colour inside.
      ctx.strokeStyle = cssv('--map-rail');
      ctx.lineWidth = (1 + 0.4 * grow) / k;
      for (const line of base.rail) {
        if (line.key) continue;
        traceLine(ctx, line.pts);
        ctx.stroke();
      }
      ctx.strokeStyle = cssv('--map-rail-case');
      ctx.lineWidth = (3.6 + 1.6 * grow) / k;
      for (const line of base.rail) {
        if (!line.key) continue;
        traceLine(ctx, line.pts);
        ctx.stroke();
      }
      ctx.lineWidth = (2 + grow) / k;
      /** @type {Record<string, string>} */
      const colours = {};
      for (const line of base.rail) {
        if (!line.key) continue;
        ctx.strokeStyle = colours[line.key] ??= cssv('--line-' + line.key);
        traceLine(ctx, line.pts);
        ctx.stroke();
      }
    }
    /** @type {[string, number][]} */
    const stationPasses = [
      ['--map-point-ring', 2.6 + 1.4 * grow],
      ['--map-point', 1.5 + grow]
    ];
    for (const [v, r] of stationPasses) {
      ctx.fillStyle = cssv(v);
      for (const st of base.stations) {
        ctx.beginPath();
        ctx.arc(st.p[0], st.p[1], r / k, 0, TAU);
        ctx.fill();
      }
    }
    if (layers.boat) {
      // The same light ring as the stations, so a pier shows on every band.
      /** @type {[string, number][]} */
      const pierPasses = [
        ['--map-point-ring', 2.6],
        ['--map-boat', 1.7]
      ];
      for (const [v, r] of pierPasses) {
        ctx.fillStyle = cssv(v);
        for (const f of base.feeders) {
          ctx.beginPath();
          ctx.arc(f.p[0], f.p[1], r / k, 0, TAU);
          ctx.fill();
        }
      }
    }
    ctx.restore();

    // The selected and hovered stations, in screen space so they keep their size at every zoom.
    /** @type {[Pt | null, number][]} */
    const marks = [
      [selected, 8],
      [hover, 6]
    ];
    for (const [item, r] of marks) {
      if (!item) continue;
      ctx.beginPath();
      ctx.arc(item.p[0] * k + tx, item.p[1] * k + ty, r, 0, TAU);
      // A light disc with a dark edge reads on every band, including the red one.
      ctx.fillStyle = cssv('--map-point-ring');
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = cssv('--map-point');
      ctx.stroke();
    }
    // The label names the station under the pointer, or the rail line when no station is near.
    let label = '';
    let hx = 0;
    let hy = 0;
    if (hover?.props.station) {
      hx = hover.p[0] * k + tx;
      hy = hover.p[1] * k + ty;
      label = hover.props.station + (hover.props.exits ? ', ' + hover.props.exits + ' exits' : '');
    } else if (hoverLine) {
      hx = hoverLine.x;
      hy = hoverLine.y;
      label = hoverLine.label + ' line';
    }
    if (label) {
      ctx.font = '500 16px ' + getComputedStyle(document.body).fontFamily;
      const wdt = ctx.measureText(label).width + 20;
      const bx = Math.min(Math.max(8, hx + 12), w - wdt - 8);
      const by = Math.max(8, hy - 42);
      ctx.fillStyle = cssv('--bg');
      ctx.fillRect(bx, by, wdt, 32);
      ctx.fillStyle = cssv('--text');
      ctx.fillText(label, bx + 10, by + 22);
    }
  }

  /* -------------------------------------------------------------- load ---- */

  /** @param {string} message */
  function fail(message) {
    if (!alive) return;
    errorMsg = message;
    status = 'error';
  }

  /** Loads the band or station-count layer for the current view, then draws. */
  function loadLayer() {
    const v = view;
    const file = v === 'walk' ? bandsFile() : 'primal_15.geojson';
    loadJSON(file).then(
      (fc) => {
        if (!alive) return;
        let polys = prepared.get(file);
        if (!polys) {
          polys = prepPolygons(fc);
          // Largest area first, so nearer bands and higher counts paint over the rest.
          if (v === 'walk') polys.sort((a, b) => BAND_RANK[a.props.class] - BAND_RANK[b.props.class]);
          else polys.sort((a, b) => parseInt(a.props.class, 10) - parseInt(b.props.class, 10));
          prepared.set(file, polys);
        }
        if (v === 'walk') {
          if (file === bandsFile()) bands = polys;
        } else {
          primal = polys;
        }
        draw();
        if (status === 'loading') status = 'ready';
      },
      () => fail('These map layers could not be loaded.')
    );
  }

  /* ----------------------------------------------------------- controls ---- */

  /** @param {'walk' | 'stations15'} v */
  function setView(v) {
    view = v;
    loadLayer();
  }

  /** @param {number} s */
  function setSpeed(s) {
    speed = s;
    loadLayer();
  }

  /**
   * @param {Layer} name
   * @param {boolean} on
   */
  function toggle(name, on) {
    layers[name] = on;
    if (name === 'boat') loadLayer();
    if (layers.catchments && !catchments) {
      loadJSON('station_iso.geojson').then(
        (fc) => {
          if (!alive) return;
          catchments = prepPolygons(fc);
          draw();
        },
        () => {}
      );
    }
    draw();
  }

  /**
   * @param {number} factor
   * @param {number} [cx] canvas x to zoom around; the centre when left out
   * @param {number} [cy]
   */
  function zoom(factor, cx, cy) {
    stopFly();
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = cx ?? rect.width / 2;
    const py = cy ?? rect.height / 2;
    const k2 = clampK(t.k * factor);
    const r = k2 / t.k;
    t = { k: k2, tx: px - (px - t.tx) * r, ty: py - (py - t.ty) * r };
    draw();
  }

  /** @param {XY} d */
  function pan(d) {
    stopFly();
    t = { k: t.k, tx: t.tx + d[0], ty: t.ty + d[1] };
    draw();
  }

  function resetView() {
    selected = null;
    hover = null;
    hoverLine = null;
    findMsg = '';
    const from = t;
    fit();
    const to = t;
    t = from;
    flyTo(to);
  }

  function downloadPng() {
    if (!canvas) return;
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download =
      'tbrg-walk-access-' +
      (view === 'walk' ? speed + 'kmh' + (layers.boat ? '-boat' : '') : 'stations-15min') +
      '.png';
    a.click();
  }

  /** @param {SubmitEvent} e */
  function find(e) {
    e.preventDefault();
    stopFly();
    const q = query.trim().toLowerCase();
    if (!q) {
      findMsg = 'Type a station name.';
      return;
    }
    const hit = base?.stations.find((st) => (st.props.station ?? '').toLowerCase().includes(q));
    if (!hit) {
      findMsg = 'No station matches that name.';
      selected = null;
      draw();
      return;
    }
    selected = hit;
    hover = hit;
    findMsg = hit.props.station;
    const k = clampK(Math.max(4 * fitK, t.k));
    flyTo({ k, tx: size.w / 2 - hit.p[0] * k, ty: size.h / 2 - hit.p[1] * k });
  }

  /* ------------- pointer: drag to pan, pinch or wheel to zoom, hover to name ---- */

  /** @type {Map<number, { x: number, y: number }>} */
  const pointers = new Map();
  /** @type {{ tx: number, ty: number, x: number, y: number } | null} */
  let drag = null;
  /** @type {{ dist: number, t: Transform } | null} */
  let pinch = null;

  /**
   * @param {number} clientX
   * @param {number} clientY
   */
  function nearest(clientX, clientY) {
    if (!base || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    /** @type {Pt | null} */
    let best = null;
    let bestD = 100; // 10 px, squared
    for (const st of base.stations) {
      const d = (st.p[0] * t.k + t.tx - sx) ** 2 + (st.p[1] * t.k + t.ty - sy) ** 2;
      if (d < bestD) {
        bestD = d;
        best = st;
      }
    }
    // With no station under the pointer, look for a named rail line within 7 px.
    /** @type {{ label: string, x: number, y: number } | null} */
    let line = null;
    if (!best && layers.rail) {
      let lineD = 49;
      for (const ln of base.rail) {
        if (!ln.key) continue;
        for (let i = 1; i < ln.pts.length; i++) {
          const ax = ln.pts[i - 1][0] * t.k + t.tx;
          const ay = ln.pts[i - 1][1] * t.k + t.ty;
          const vx = ln.pts[i][0] * t.k + t.tx - ax;
          const vy = ln.pts[i][1] * t.k + t.ty - ay;
          const len = vx * vx + vy * vy;
          const u = len ? Math.min(1, Math.max(0, ((sx - ax) * vx + (sy - ay) * vy) / len)) : 0;
          const d = (sx - ax - u * vx) ** 2 + (sy - ay - u * vy) ** 2;
          if (d < lineD) {
            lineD = d;
            line = { label: ln.label, x: sx, y: sy };
          }
        }
      }
    }
    const same =
      line && hoverLine
        ? line.label === hoverLine.label && line.x === hoverLine.x && line.y === hoverLine.y
        : line === hoverLine;
    if (best !== hover || !same) {
      hover = best;
      hoverLine = line;
      draw();
    }
  }

  /** @param {PointerEvent & { currentTarget: HTMLCanvasElement }} e */
  function onPointerDown(e) {
    stopFly();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = [...pointers.values()];
    if (p.length === 1) {
      drag = { tx: t.tx, ty: t.ty, x: e.clientX, y: e.clientY };
      e.currentTarget.style.cursor = 'grabbing';
    } else if (p.length === 2) {
      pinch = { dist: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1, t: { ...t } };
      drag = null;
    }
  }

  /** @param {PointerEvent & { currentTarget: HTMLCanvasElement }} e */
  function onPointerMove(e) {
    if (pointers.has(e.pointerId)) {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const p = [...pointers.values()];
      if (p.length >= 2 && pinch) {
        const dist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1;
        const rect = e.currentTarget.getBoundingClientRect();
        const cx = (p[0].x + p[1].x) / 2 - rect.left;
        const cy = (p[0].y + p[1].y) / 2 - rect.top;
        const k2 = clampK(pinch.t.k * (dist / pinch.dist));
        const r = k2 / pinch.t.k;
        t = { k: k2, tx: cx - (cx - pinch.t.tx) * r, ty: cy - (cy - pinch.t.ty) * r };
        draw();
        return;
      }
      if (p.length === 1 && drag) {
        t = { k: t.k, tx: drag.tx + (e.clientX - drag.x), ty: drag.ty + (e.clientY - drag.y) };
        draw();
        return;
      }
    }
    nearest(e.clientX, e.clientY);
  }

  /** @param {PointerEvent & { currentTarget: HTMLCanvasElement }} e */
  function onPointerUp(e) {
    pointers.delete(e.pointerId);
    e.currentTarget.style.cursor = 'grab';
    const p = [...pointers.values()];
    if (p.length < 2) pinch = null;
    // When a pinch ends with one finger still down, the drag restarts from that finger, so the map
    // does not jump.
    drag = p.length ? { tx: t.tx, ty: t.ty, x: p[0].x, y: p[0].y } : null;
  }

  /** @param {WheelEvent & { currentTarget: HTMLCanvasElement }} e */
  function onWheel(e) {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    zoom(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX - rect.left, e.clientY - rect.top);
  }

  /* ---------------------------------------------------- size and theme ---- */

  function resize() {
    if (!box || !canvas) return;
    const w = Math.max(280, Math.round(box.clientWidth));
    const h = Math.min(620, Math.max(320, Math.round(w * 0.56)));
    // Set the height before the first draw, so the panel does not change height when it lands.
    canvas.style.height = h + 'px';
    if (w === size.w && h === size.h) return;
    const first = !fitted;
    size = { w, h };
    stopFly();
    // A new width refits the map and drops the reader's zoom.
    if (!first) fit();
    draw();
  }

  onMount(() => {
    const ro = new ResizeObserver(() => resize());
    if (box) ro.observe(box);
    const mo = new MutationObserver(() => draw());
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    resize();

    // The first draw waits for the label face; the layers load meanwhile.
    const font = (document.fonts ? document.fonts.load(LABEL_FONT) : Promise.resolve()).catch(
      () => {}
    );
    font.then(() => {
      if (!alive) return;
      fontReady = true;
      draw();
    });
    Promise.all([
      loadJSON('khet.geojson'),
      loadJSON('rail.geojson'),
      loadJSON('stations.geojson'),
      loadJSON('feeders.geojson'),
      font
    ]).then(
      ([khet, railLayer, stations, feeders]) => {
        if (!alive) return;
        fontReady = true;
        base = {
          khet: prepPolygons(khet),
          rail: prepLines(railLayer),
          stations: prepPoints(stations),
          feeders: prepPoints(feeders)
        };
        bounds = stationBounds(base.stations, 0.07);
        fitted = false;
        stationNames = base.stations.map((st) => st.props.station ?? '');
        draw();
        loadLayer();
      },
      () => fail('The map layers could not be loaded.')
    );

    return () => {
      alive = false;
      stopFly();
      ro.disconnect();
      mo.disconnect();
    };
  });
</script>

<div class="map" data-map data-state={status}>
  <div class="map__controls">
    <div class="control">
      <p class="control__label" id="map-view-label">Show</p>
      <div class="seg" role="group" aria-labelledby="map-view-label">
        <button
          type="button"
          data-view="walk"
          aria-pressed={view === 'walk'}
          onclick={() => setView('walk')}>Walk time to the nearest station</button
        >
        <button
          type="button"
          data-view="stations15"
          aria-pressed={view === 'stations15'}
          onclick={() => setView('stations15')}>Number of stations in 15 minutes</button
        >
      </div>
    </div>
    <div class="control">
      <p class="control__label" id="map-speed-label">Walking speed</p>
      <div class="seg" role="group" aria-labelledby="map-speed-label">
        {#each SPEEDS as [s, word] (s)}
          <button
            type="button"
            data-speed={s}
            aria-pressed={speed === s}
            disabled={view !== 'walk'}
            onclick={() => setSpeed(s)}>{word}, {s} km/h</button
          >
        {/each}
      </div>
    </div>
    <fieldset class="control">
      <legend class="control__label">Layers</legend>
      <div class="checks">
        {#each LAYERS as [name, label] (name)}
          <label
            ><input
              type="checkbox"
              data-toggle={name}
              checked={layers[name]}
              onchange={(e) => toggle(name, e.currentTarget.checked)}
            />
            {label}</label
          >
        {/each}
      </div>
    </fieldset>
    <form class="control map__find" data-find onsubmit={find}>
      <label class="control__label" for="station-find">Find a station</label>
      <div class="map__find-row">
        <input
          id="station-find"
          type="search"
          list="station-list"
          placeholder="e.g. Ari, Asok, Bang Sue"
          bind:value={query}
        />
        <datalist id="station-list">
          {#each stationNames as name, i (i)}
            <option value={name}></option>
          {/each}
        </datalist>
        <button type="submit" class="btn">Find</button>
      </div>
      <p class="map__found" role="status" data-find-msg>{findMsg}</p>
    </form>
  </div>

  <div class="map__stage panel on-surface">
    <!-- The figure holds the canvas and its caption, which HTML wants as its first or last child;
         the buttons and legends follow on the same panel. -->
    <figure>
      <div class="map__canvas" data-box bind:this={box}>
        <canvas
          aria-hidden="true"
          bind:this={canvas}
          onpointerdown={onPointerDown}
          onpointermove={onPointerMove}
          onpointerup={onPointerUp}
          onpointercancel={onPointerUp}
          onwheel={onWheel}
        ></canvas>
        <p
          class="map__status"
          role={status === 'error' ? 'alert' : 'status'}
          data-status
          hidden={status === 'ready'}
        >
          {#if status === 'error'}
            {errorMsg}
            <button type="button" class="btn" onclick={() => location.reload()}>Retry</button>
          {:else}
            Loading map layers
          {/if}
        </p>
      </div>
      <figcaption data-summary>{summary}</figcaption>
    </figure>
    <div class="map__nav">
      <div class="map__pad" role="group" aria-label="Move and zoom the map">
        {#each MOVES as move (move.dir)}
          <button
            type="button"
            class="btn icon-btn"
            data-pan={move.dir}
            aria-label={move.label}
            onclick={() => pan(move.d)}><Icon icon={move.icon} size={16} /></button
          >
        {/each}
        <button
          type="button"
          class="btn icon-btn"
          data-zoom="in"
          aria-label="Zoom in"
          onclick={() => zoom(1.3)}><Icon icon={Add} size={16} /></button
        >
        <button
          type="button"
          class="btn icon-btn"
          data-zoom="out"
          aria-label="Zoom out"
          onclick={() => zoom(1 / 1.3)}><Icon icon={Subtract} size={16} /></button
        >
      </div>
      <button type="button" class="btn" data-reset onclick={resetView}>Reset view</button>
      <button type="button" class="btn" data-png onclick={downloadPng}>Download image (PNG)</button>
    </div>
    <div class="legends">
      <div class="legend" data-legend="walk" hidden={view !== 'walk'}>
        <p class="legend__title">Stations within reach at the selected walking speed</p>
        <ul class="keys">
          {#each BAND_KEYS as [v, label] (v)}
            <li><span class="swatch" style:background="var({v})"></span>{label}</li>
          {/each}
        </ul>
      </div>
      <div class="legend" data-legend="stations15" hidden={view !== 'stations15'}>
        <p class="legend__title">Stations reachable on foot in 15 minutes</p>
        <ul class="keys">
          {#each PRIMAL_KEYS as [v, label] (v)}
            <li><span class="swatch" style:background="var({v})"></span>{label}</li>
          {/each}
        </ul>
      </div>
      <div class="legend" data-lines hidden={!layers.rail}>
        <p class="legend__title">Rail lines</p>
        <ul class="keys">
          <!-- Each key shows the line as the map draws it: its colour inside a dark edge, on the
               under-5-minute band. -->
          {#each LINE_KEYS as [key, name] (key)}
            <li>
              <svg class="line-swatch" viewBox="0 0 36 20" width="36" height="20" aria-hidden="true"
                ><rect width="36" height="20" style="fill: var(--band-1)" /><path
                  d="M0 10h36"
                  style="stroke: var(--map-rail-case)"
                  stroke-width="8"
                /><path d="M0 10h36" style="stroke: var(--line-{key})" stroke-width="4" /></svg
              >{name}
            </li>
          {/each}
          <li>
            <svg class="line-swatch" viewBox="0 0 36 20" width="36" height="20" aria-hidden="true"
              ><rect width="36" height="20" style="fill: var(--band-1)" /><path
                d="M0 10h36"
                style="stroke: var(--map-rail-case)"
                stroke-width="3"
              /></svg
            >Other track
          </li>
        </ul>
        <p class="meta">
          The rail layer has no track for the Airport Rail Link or the SRT Red lines. Their stations
          are on the map.
        </p>
      </div>
    </div>
  </div>
</div>

<style>
  .map__controls {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 1.5rem 2.5rem;
  }
  .control {
    display: grid;
    gap: 0.4rem;
    align-content: start;
  }
  .control__label {
    font-weight: 600;
  }
  .checks {
    display: flex;
    flex-wrap: wrap;
    gap: 0 1.5rem;
  }
  .checks label {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 2.75rem;
    font-weight: 400;
  }
  .checks input {
    width: 1.25rem;
    height: 1.25rem;
    margin: 0;
  }
  .map__find-row {
    display: flex;
    gap: 0.5rem;
  }
  .map__find input {
    width: 16rem;
    min-width: 0;
  }
  .map__found {
    font-weight: 600;
  }
  .map__stage {
    margin-top: 1.75rem;
  }
  .map__canvas {
    position: relative;
  }
  .map__canvas canvas {
    width: 100%;
    cursor: grab;
    touch-action: none;
  }
  .map__status {
    position: absolute;
    inset: 0;
    display: grid;
    place-content: center;
    justify-items: center;
    gap: 0.75rem;
    max-width: none;
    text-align: center;
  }
  .map__nav,
  .map__pad {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }
  .map__nav {
    margin-top: 1.25rem;
  }
  .icon-btn {
    width: 3rem;
    padding: 0;
  }
  .legends {
    display: grid;
    gap: 1.5rem 3.5rem;
    margin-top: 1.75rem;
  }
  .legend__title {
    font-weight: 600;
  }
  .keys {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1.5rem;
    margin-top: 0.5rem;
  }
  .keys li {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
  }
  .swatch {
    flex: none;
    width: 1.25rem;
    height: 1.25rem;
  }
  .line-swatch {
    flex: none;
  }
  .legend .meta {
    margin-top: 0.6rem;
  }
  @container (min-width: 56rem) {
    .legends {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
</style>
