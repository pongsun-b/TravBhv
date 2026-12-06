<script>
  /**
   * Model accuracy in two views of the same data, Tree first; the choice is not stored.
   *
   * Tree: a node-and-line tree that follows the reader's focus. At rest the root is
   * the one large node and everything else is a small disc. Clicking a node makes it
   * the focus: it grows, the row it links to grows a step and shows its values, the
   * links into that row turn solid, and the nodes behind it shrink and step left.
   * Branches that are not open shrink to grey dots. States differ by size and colour
   * only, and all text is drawn at 16 px without scaling; on a narrow page the tree
   * scrolls sideways in its own box.
   *
   * Table: each model's measures as bars on a 0 to 25% scale.
   */
  import { Tween, prefersReducedMotion } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';

  /** @typedef {import('#lib/data/holiday-traffic.js').AccuracyNode} AccuracyNode */
  /**
   * @typedef {AccuracyNode & { id: string, depth: number, parent: TreeNode | null, kids: TreeNode[] }} TreeNode
   *   a data node with its place in the tree; id is the path of child indexes, such as '0.1.0'
   */
  /** @typedef {{ from: TreeNode, to: TreeNode }} Link */
  /** @typedef {'focus' | 'next' | 'behind' | 'rest' | 'aside'} Role */

  /** @type {{ tree: AccuracyNode, unit?: string }} */
  let { tree, unit = '%' } = $props();

  let view = $state(/** @type {'tree' | 'table'} */ ('tree'));

  const ROW = 84; // a leaf row inside the open branch
  const EDGE = 72; // between a leaf of the open branch and a leaf outside it
  const SQUEEZE = 30; // a leaf row in a branch that is not open
  const COL = 180;
  const STEP_BACK = 36; // how far nodes behind the focus retreat to the left
  /* The left pad keeps the root's label inside the picture when the root steps back. */
  const PAD = { t: 48, b: 64, l: 100, r: 100 };
  /** @type {Record<Role, number>} ball radius in pixels for each role */
  const RADIUS = { focus: 32, next: 26, behind: 14, rest: 14, aside: 8 };
  /* A ball shows its value once it is large enough to hold 16 px text. */
  const TEXT_MIN_R = 22;

  /* Structure only: ids, depths, parents and links. Positions come from place(). */
  /** @param {AccuracyNode} root */
  function build(root) {
    /** @type {TreeNode[]} */
    const nodes = [];
    /** @type {Link[]} */
    const links = [];
    /**
     * @param {AccuracyNode} node
     * @param {number} depth
     * @param {TreeNode | null} parent
     * @param {string} id
     * @returns {TreeNode}
     */
    function walk(node, depth, parent, id) {
      /** @type {TreeNode} */
      const self = { ...node, id, depth, parent, kids: [] };
      nodes.push(self);
      self.kids = (node.children ?? []).map((k, i) => walk(k, depth + 1, self, `${id}.${i}`));
      for (const k of self.kids) links.push({ from: self, to: k });
      return self;
    }
    walk(root, 0, null, '0');
    return { nodes, links, leaves: nodes.filter((n) => !n.kids.length).length };
  }

  const shape = $derived(build(tree));
  const maxDepth = $derived(Math.max(...shape.nodes.map((n) => n.depth)));
  const height = $derived(PAD.t + PAD.b + (shape.leaves - 1) * ROW);
  const width = $derived(PAD.l + maxDepth * COL + PAD.r);

  // Cast the initial value: an annotated null would narrow to null in the $derived below.
  let focusId = $state(/** @type {string | null} */ (null));
  const focus = $derived(shape.nodes.find((n) => n.id === focusId) ?? null);
  /* At rest the root leads but does not open its row yet. */
  const lead = $derived(focus ?? shape.nodes[0]);

  const ancestors = $derived.by(() => {
    /** @type {Set<string>} */
    const ids = new Set();
    for (let n = focus?.parent; n; n = n.parent) ids.add(n.id);
    return ids;
  });

  /* Every node in the focused branch, the focus included. */
  const branch = $derived.by(() => {
    /** @type {Set<string>} */
    const ids = new Set();
    /** @param {TreeNode} n */
    const add = (n) => {
      ids.add(n.id);
      n.kids.forEach(add);
    };
    add(lead);
    return ids;
  });

  /**
   * @param {TreeNode} n
   * @returns {Role}
   */
  function role(n) {
    if (n.id === lead.id) return 'focus';
    if (focus && n.parent?.id === focus.id) return 'next';
    if (ancestors.has(n.id)) return 'behind';
    if (focus && !branch.has(n.id)) return 'aside';
    return 'rest';
  }

  /*
   * Positions for the current focus. Columns never move, so a node keeps its x
   * when it is focused; only the nodes behind it step back to the left. Leaves
   * in the focused branch keep full spacing, leaves elsewhere are squeezed, and
   * the whole set is shifted so the focus sits in the vertical middle.
   */
  function place() {
    // Each id is set before it is read, so the lookups below cast away undefined.
    /** @type {Map<string, { y: number }>} */
    const pos = new Map();
    let y = 0;
    /** @type {TreeNode | null} */
    let prev = null; // previous leaf, to size the gap before this one
    /** @param {TreeNode} n */
    const walk = (n) => {
      if (n.kids.length) {
        n.kids.forEach(walk);
        const first = /** @type {{ y: number }} */ (pos.get(n.kids[0].id)).y;
        const last = /** @type {{ y: number }} */ (pos.get(n.kids[n.kids.length - 1].id)).y;
        pos.set(n.id, { y: (first + last) / 2 });
        return;
      }
      // Full spacing between two leaves of the open branch, room for a caption at its edges.
      if (prev) {
        const inside = Number(branch.has(prev.id)) + Number(branch.has(n.id));
        y += inside === 2 ? ROW : inside === 1 ? EDGE : SQUEEZE;
      }
      pos.set(n.id, { y });
      prev = n;
    };
    walk(shape.nodes[0]);

    const ys = [...pos.values()].map((p) => p.y);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    const want = height / 2 - /** @type {{ y: number }} */ (pos.get(lead.id)).y;
    const shift = Math.min(Math.max(want, PAD.t - top), height - PAD.b - bottom);

    const out = [];
    for (const n of shape.nodes) {
      const x = PAD.l + n.depth * COL - (ancestors.has(n.id) ? STEP_BACK : 0);
      out.push(x, /** @type {{ y: number }} */ (pos.get(n.id)).y + shift, RADIUS[role(n)]);
    }
    return out;
  }

  /* At rest the tree uses its natural, evenly spaced layout. */
  function rest() {
    const out = [];
    let row = 0;
    // Each id is set before it is read, so the lookups below cast away undefined.
    /** @type {Map<string, number>} */
    const ys = new Map();
    /** @param {TreeNode} n */
    const walk = (n) => {
      if (n.kids.length) {
        n.kids.forEach(walk);
        const first = /** @type {number} */ (ys.get(n.kids[0].id));
        const last = /** @type {number} */ (ys.get(n.kids[n.kids.length - 1].id));
        ys.set(n.id, (first + last) / 2);
      } else ys.set(n.id, PAD.t + row++ * ROW);
    };
    walk(shape.nodes[0]);
    for (const n of shape.nodes) out.push(PAD.l + n.depth * COL, /** @type {number} */ (ys.get(n.id)), RADIUS[role(n)]);
    return out;
  }

  /* x, y and radius of every node, moved together; no move takes longer than 300 ms. */
  const xyr = new Tween(rest(), { duration: 300, easing: cubicOut });
  $effect(() => {
    const next = focus ? place() : rest();
    xyr.set(next, prefersReducedMotion.current ? { duration: 0 } : undefined);
  });

  const index = $derived(new Map(shape.nodes.map((n, i) => [n.id, i])));
  // index holds every node in shape, so the lookups cast away undefined.
  /** @param {TreeNode} n */
  const at = (n) => /** @type {number} */ (index.get(n.id)) * 3;
  /** @param {TreeNode} n */
  const nx = (n) => xyr.current[at(n)];
  /** @param {TreeNode} n */
  const ny = (n) => xyr.current[at(n) + 1];
  /** @param {TreeNode} n */
  const nr = (n) => xyr.current[at(n) + 2];

  /** @param {Link} l */
  function linkRole(l) {
    if (focus && l.from.id === focus.id) return 'open';
    if (focus && ancestors.has(l.from.id) && (l.to.id === focus.id || ancestors.has(l.to.id))) return 'trail';
    if (focus && !branch.has(l.to.id)) return 'aside';
    return 'rest';
  }

  const trail = $derived.by(() => {
    const out = [];
    for (let n = focus; n; n = n.parent) out.unshift(n);
    return out;
  });

  /** @param {number} v */
  const tone = (v) => (v < 10 ? 'good' : v < 20 ? 'mid' : 'high');
  /** @param {TreeNode} n */
  const kind = (n) => (n.depth === 0 ? 'root' : typeof n.value === 'number' ? tone(n.value) : 'group');
  /** @param {TreeNode} n */
  const inside = (n) =>
    typeof n.value === 'number'
      ? n.value.toFixed(2)
      : n.depth === 0
        ? n.value
        : n.label.split(' ').map((w) => w[0]).join('');
  /** @param {Link} l */
  const linkPath = (l) => {
    const x1 = nx(l.from);
    const x2 = nx(l.to);
    const y1 = ny(l.from);
    const y2 = ny(l.to);
    const mx = (x1 + x2) / 2;
    return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
  };

  /* Clicking the focus again steps back to its parent; stepping back from the root resets. */
  /** @param {TreeNode} n */
  function pick(n) {
    if (n.id === focusId) focusId = n.parent?.id ?? null;
    else focusId = n.id;
  }
  /**
   * @param {KeyboardEvent} e
   * @param {TreeNode} n
   */
  const onKey = (e, n) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pick(n);
    }
  };

  /* ------------------------------------------------------------ table view */

  /** @typedef {{ label: string, value: number, depth: number }} BarRow */
  const SCALE_MAX = 25; // percent at the full bar width

  /**
   * @param {AccuracyNode[]} nodes
   * @param {number} depth
   * @returns {BarRow[]}
   */
  function rows(nodes, depth) {
    return nodes.flatMap((n) => [
      ...(typeof n.value === 'number' ? [{ label: n.label, value: n.value, depth }] : []),
      ...rows(n.children ?? [], depth + 1)
    ]);
  }

  /* One group per model and test year: "Transformer, test 2023". */
  const groups = $derived(
    (tree.children ?? []).map((g) => ({
      title: g.note ? `${g.label}, ${g.note.charAt(0).toLowerCase()}${g.note.slice(1)}` : g.label,
      rows: rows(g.children ?? [], 0)
    }))
  );
</script>

<div class="seg acc__views">
  <button type="button" aria-pressed={view === 'tree'} onclick={() => (view = 'tree')}>Tree</button>
  <button type="button" aria-pressed={view === 'table'} onclick={() => (view = 'table')}>Table</button>
</div>

{#if view === 'tree'}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="tree-scroll" role="region" aria-label="Model accuracy breakdown" tabindex="0">
    <svg {width} {height} viewBox="0 0 {width} {height}">
      {#each shape.links as l (l.to.id)}
        <path class="link link--{linkRole(l)}" d={linkPath(l)} />
      {/each}

      {#each shape.nodes as n (n.id)}
        {@const r = nr(n)}
        <!--
          The name lists the words the node shows in DOM order: the caption, then the
          ball. The caption sits below the ball, so putting it first draws the same
          picture. The spaces draw nothing; they keep the words apart in the text.
        -->
        <g
          class="node node--{kind(n)} is-{role(n)}"
          transform="translate({nx(n)},{ny(n)})"
          role="button"
          tabindex="0"
          aria-pressed={n.id === focusId}
          aria-label="{n.label}{n.note ? `, ${n.note}` : ''}: {inside(n)}{typeof n.value === 'number' ? unit : ''}"
          onclick={() => pick(n)}
          onkeydown={(e) => onKey(e, n)}
        >
          <g class="caption">
            <text class="label" y={r + 18} text-anchor="middle">{n.label}</text>{' '}
            {#if n.note}<text class="note" y={r + 38} text-anchor="middle">{n.note}</text>{/if}
          </g>{' '}
          <circle class="ring" r={r + 5} />
          <circle class="ball" {r} />
          {#if r >= TEXT_MIN_R}
            <text class="ball__text" text-anchor="middle" dominant-baseline="central">{inside(n)}</text>
          {/if}
        </g>
      {/each}
    </svg>
  </div>

  <p class="trail" aria-live="polite">
    {#if focus}
      {#each trail as n, i (n.id)}
        {#if i}{', '}{/if}<span class:trail__end={i === trail.length - 1}
          >{n.label}{n.note ? ` (${n.note})` : ''}{typeof n.value === 'number' ? ` ${n.value.toFixed(2)}${unit}` : ''}</span
        >
      {/each}
    {:else}
      Click a node to open its branch. Click it again to step back.
    {/if}
  </p>

  <ul class="key" aria-label="Color key">
    <li><span class="k k--good"></span>Under 10%</li>
    <li><span class="k k--mid"></span>10 to 20%</li>
    <li><span class="k k--high"></span>20% and over</li>
  </ul>
{:else}
  <div class="acc-table">
    {#each groups as g, gi (gi)}
      <div class="acc-group">
        <h4>{g.title}</h4>
        <ul>
          {#each g.rows as row, ri (ri)}
            <li class:child={row.depth > 0}>
              <span class="acc-row__label">{row.label}</span>
              <span class="acc-row__bar" aria-hidden="true">
                <span style:width="{(Math.min(row.value, SCALE_MAX) / SCALE_MAX) * 100}%"></span>
              </span>
              <span class="acc-row__value">{row.value.toFixed(2)}{unit}</span>
            </li>
          {/each}
        </ul>
      </div>
    {/each}
  </div>
{/if}

<style>
  .tree-scroll {
    margin-top: 1.5rem;
    overflow-x: auto;
  }

  /* Drawn at its own size, so the text stays at 16 px; the box scrolls when the page is narrower. */
  svg {
    max-width: none;
  }

  /* ----- links ----- */

  .link {
    fill: none;
    stroke: var(--text-2);
    stroke-width: 1.5;
    stroke-dasharray: 4 5;
  }

  .link--aside {
    stroke-width: 1;
    stroke-dasharray: 2 4;
  }

  .link--trail {
    stroke-width: 2;
    stroke-dasharray: none;
  }

  .link--open {
    stroke: var(--accent);
    stroke-width: 3;
    stroke-dasharray: none;
  }

  /* ----- nodes: one solid fill per kind; faded states are smaller and grey ----- */

  /* Chrome outlines a clicked SVG group as well; the ring below marks keyboard focus instead. */
  .node {
    cursor: pointer;
    outline: none;
  }

  /* The focus outline, drawn as a ring because an outline on an SVG group is not reliable. */
  .ring {
    display: none;
    fill: none;
    stroke: var(--focus);
    stroke-width: 3;
  }

  .node:focus-visible .ring {
    display: inline;
  }

  .node--root .ball {
    fill: var(--text);
  }

  .node--group .ball {
    fill: var(--accent);
  }

  /* Accuracy bands: chart data colours, the same in both themes. */
  .node--good .ball,
  .k--good {
    fill: #22a55b;
    background: #22a55b;
  }

  .node--mid .ball,
  .k--mid {
    fill: #f2c14e;
    background: #f2c14e;
  }

  .node--high .ball,
  .k--high {
    fill: #c8443a;
    background: #c8443a;
  }

  .is-aside .ball {
    fill: var(--text-2);
  }

  .ball__text {
    font-size: 16px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    fill: #23262b;
  }

  .node--root .ball__text {
    fill: var(--bg);
  }

  .node--group .ball__text {
    fill: var(--accent-text);
  }

  .node--high .ball__text {
    fill: #ffffff;
  }

  .label,
  .note {
    font-size: 16px;
  }

  .label {
    fill: var(--text);
  }

  .is-focus .label {
    font-weight: 600;
  }

  .is-rest .label,
  .is-behind .label,
  .note {
    fill: var(--text-2);
  }

  /* Branches that are not open drop their captions until the pointer or keyboard reaches them. */
  .is-aside .caption {
    visibility: hidden;
  }

  .node:focus-visible .caption {
    visibility: visible;
  }

  @media (hover: hover) and (pointer: fine) {
    .node:hover .caption {
      visibility: visible;
    }
  }

  /* ----- trail and key ----- */

  .trail {
    min-height: 1.6rem;
    margin-top: 1rem;
    font-size: 1rem;
    line-height: 1.5;
    color: var(--text-2);
  }

  .trail__end {
    color: var(--text);
    font-weight: 600;
  }

  .key {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1.5rem;
    margin-top: 0.75rem;
    font-size: 1rem;
    line-height: 1.5;
  }

  .key li {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
  }

  .k {
    flex: none;
    width: 0.875rem;
    height: 0.875rem;
    border-radius: 50%;
  }

  /* ----- table view ----- */

  .acc-table {
    display: grid;
    gap: 2rem;
    max-width: 40rem;
    margin-top: 1.5rem;
  }

  .acc-group ul {
    display: grid;
    gap: 0.5rem;
    margin-top: 0.75rem;
  }

  .acc-group li {
    display: grid;
    grid-template-columns: 10rem minmax(0, 1fr) 4.5rem;
    align-items: center;
    gap: 0.75rem;
    font-size: 1rem;
    line-height: 1.4;
  }

  .acc-group li.child .acc-row__label {
    padding-left: 1rem;
  }

  .acc-row__bar span {
    display: block;
    height: 1rem;
    background: var(--accent);
  }

  .acc-row__value {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
</style>
