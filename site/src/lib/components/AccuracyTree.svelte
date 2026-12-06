<script>
  /**
   * Node-and-line tree that follows the reader's focus. At rest the root is the
   * one large node and everything else is small and faded. Clicking a node makes
   * it the focus: it grows, the row it links to grows a step and comes clear, the
   * links into that row turn solid, and the nodes behind it shrink and step left.
   * Rows further on stay small and faded until they are focused in turn.
   */
  import { Tween } from 'svelte/motion';
  import { cubicOut } from 'svelte/easing';

  /** @typedef {import('#lib/data/holiday-traffic.js').AccuracyNode} AccuracyNode */
  /**
   * @typedef {AccuracyNode & { id: string, depth: number, parent: TreeNode | null, kids: TreeNode[] }} TreeNode
   *   a data node with its place in the tree; id is the path of child indexes, such as '0.1.0'
   */
  /** @typedef {{ from: TreeNode, to: TreeNode }} Link */

  /** @type {{ tree: AccuracyNode, unit?: string }} */
  let { tree, unit = '%' } = $props();

  const ROW = 78; // a leaf row inside the open branch
  const SQUEEZE = 30; // a leaf row in a branch that is not open
  const COL = 190;
  const STEP_BACK = 36; // how far nodes behind the focus retreat to the left
  const PAD = { t: 44, l: 72 };
  const SCALE = { focus: 1.75, next: 1.25, behind: 0.7, rest: 0.72, aside: 0.5 };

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
  const height = $derived(PAD.t * 2 + (shape.leaves - 1) * ROW);
  const width = $derived(PAD.l + maxDepth * COL + 170);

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
      // Full spacing only between two leaves of the open branch.
      if (prev) y += branch.has(prev.id) && branch.has(n.id) ? ROW : SQUEEZE;
      pos.set(n.id, { y });
      prev = n;
    };
    walk(shape.nodes[0]);

    const ys = [...pos.values()].map((p) => p.y);
    const top = Math.min(...ys);
    const bottom = Math.max(...ys);
    const want = height / 2 - /** @type {{ y: number }} */ (pos.get(lead.id)).y;
    const shift = Math.min(Math.max(want, PAD.t - top), height - PAD.t - bottom);

    const out = [];
    for (const n of shape.nodes) {
      const x = PAD.l + n.depth * COL - (ancestors.has(n.id) ? STEP_BACK : 0);
      out.push(x, /** @type {{ y: number }} */ (pos.get(n.id)).y + shift);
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
    for (const n of shape.nodes) out.push(PAD.l + n.depth * COL, /** @type {number} */ (ys.get(n.id)));
    return out;
  }

  const xy = new Tween(rest(), { duration: 560, easing: cubicOut });
  $effect(() => {
    const next = focus ? place() : rest();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    xy.set(next, still ? { duration: 0 } : undefined);
  });

  const index = $derived(new Map(shape.nodes.map((n, i) => [n.id, i])));
  // index holds every node in shape, so the lookups cast away undefined.
  /** @param {TreeNode} n */
  const nx = (n) => xy.current[/** @type {number} */ (index.get(n.id)) * 2];
  /** @param {TreeNode} n */
  const ny = (n) => xy.current[/** @type {number} */ (index.get(n.id)) * 2 + 1];

  /** @param {TreeNode} n */
  function role(n) {
    if (n.id === lead.id) return 'focus';
    if (focus && n.parent?.id === focus.id) return 'next';
    if (ancestors.has(n.id)) return 'behind';
    if (focus && !branch.has(n.id)) return 'aside';
    return 'rest';
  }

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
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div class="tree-scroll" role="region" aria-label="Model accuracy breakdown" tabindex="0">
  <svg viewBox="0 0 {width} {height}" style:min-width="{width * 0.85}px">
    {#each shape.links as l (l.to.id)}
      <path class="link link--{linkRole(l)}" d={linkPath(l)} />
    {/each}

    {#each shape.nodes as n (n.id)}
      {@const r = role(n)}
      <!--
        The name lists the words the node shows in DOM order: the caption, then the
        ball. The caption sits below the ball, so putting it first draws the same
        picture. The spaces draw nothing; they keep the words apart in the text.
      -->
      <g
        class="node node--{kind(n)} is-{r}"
        transform="translate({nx(n)},{ny(n)})"
        role="button"
        tabindex="0"
        aria-pressed={n.id === focusId}
        aria-label="{n.label}{n.note ? `, ${n.note}` : ''}: {inside(n)}{typeof n.value === 'number' ? unit : ''}"
        onclick={() => pick(n)}
        onkeydown={(e) => onKey(e, n)}
      >
        <g class="caption" style:--dy="{20 * SCALE[r] + 16}px">
          <text class="label" text-anchor="middle">{n.label}</text>{' '}
          {#if n.note}<text class="note" y="14" text-anchor="middle">{n.note}</text>{/if}
        </g>{' '}
        <g class="ball" style:--s={SCALE[r]}>
          <circle r="20" />
          <text class="ball__text" text-anchor="middle" dominant-baseline="central">{inside(n)}</text>
        </g>
      </g>
    {/each}
  </svg>
</div>

<p class="trail" aria-live="polite">
  {#if focus}
    {#each trail as n, i (n.id)}
      {#if i}<span class="trail__sep">→</span>{/if}
      <span class:trail__end={i === trail.length - 1}>
        {n.label}{n.note ? ` (${n.note})` : ''}{typeof n.value === 'number' ? ` ${n.value.toFixed(2)}${unit}` : ''}
      </span>
    {/each}
  {:else}
    Click a node to open its branch. Click it again to step back.
  {/if}
</p>

<ul class="key" aria-label="Colour key">
  <li><i class="k k--good"></i>Under 10%</li>
  <li><i class="k k--mid"></i>10–20%</li>
  <li><i class="k k--high"></i>20% and over</li>
</ul>

<style>
  .tree-scroll {
    overflow-x: auto;
  }

  svg {
    width: 100%;
    height: auto;
    display: block;
    overflow: visible;
  }

  /* ----- links ----- */

  .link {
    fill: none;
    stroke: var(--line-strong);
    stroke-width: 1.4;
    stroke-dasharray: 4 5;
    opacity: 0.55;
    transition:
      stroke 0.3s,
      stroke-width 0.3s,
      opacity 0.3s;
  }

  .link--trail {
    stroke: var(--muted);
    stroke-dasharray: none;
    opacity: 0.8;
  }

  .link--open {
    stroke: var(--accent);
    stroke-width: 3.2;
    stroke-dasharray: none;
    opacity: 1;
  }

  /* ----- nodes ----- */

  .node {
    cursor: pointer;
    outline: none;
    transition: opacity 0.3s;
  }

  .ball {
    transform: scale(var(--s));
    transition: transform 0.45s cubic-bezier(0.3, 1.3, 0.5, 1);
  }

  .caption {
    transform: translateY(var(--dy));
    transition:
      transform 0.45s cubic-bezier(0.3, 1.3, 0.5, 1),
      opacity 0.3s;
  }

  .is-rest,
  .is-behind {
    opacity: 0.38;
  }

  .is-behind {
    opacity: 0.6;
  }

  /* Branches that are not open shrink and fade, labels and all. */
  .is-aside {
    opacity: 0.28;
  }

  .is-aside .caption {
    opacity: 0;
  }

  .link--aside {
    opacity: 0.3;
  }

  /* Faded nodes come clear when the pointer or keyboard reaches them. */
  .node:hover,
  .node:focus-visible,
  .node:hover .caption,
  .node:focus-visible .caption {
    opacity: 1;
  }

  .is-rest .caption {
    opacity: 0.85;
  }

  .node circle {
    stroke-width: 1.5;
  }

  .is-focus circle {
    stroke-width: 2.5;
  }

  .node:focus-visible circle {
    stroke: var(--accent);
    stroke-width: 3;
  }

  .node--root circle {
    fill: var(--ink);
    stroke: var(--ink);
  }

  .node--root .ball__text {
    fill: var(--surface);
  }

  .node--group circle {
    fill: var(--accent-soft);
    stroke: var(--accent-line);
  }

  .node--group .ball__text {
    fill: var(--accent-ink);
  }

  .node--good circle {
    fill: #e2efe9;
    stroke: #7fb39b;
  }

  .node--mid circle {
    fill: #fbf0d4;
    stroke: #d9b24f;
  }

  .node--high circle {
    fill: #f9e0dd;
    stroke: #d9776c;
  }

  .node--good .ball__text {
    fill: #235444;
  }

  .node--mid .ball__text {
    fill: #7a5a10;
  }

  .node--high .ball__text {
    fill: #8f2b22;
  }

  .ball__text {
    font-family: var(--font-mono);
    font-size: 11px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }

  .label {
    font-size: 13px;
    fill: var(--ink);
  }

  .is-focus .label {
    font-weight: 600;
  }

  .note {
    font-family: var(--font-mono);
    font-size: 11px;
    fill: var(--muted);
  }

  /* ----- trail and key ----- */

  .trail {
    min-height: 1.6rem;
    margin: var(--space-md) 0 0;
    font-size: var(--fs-sm);
    color: var(--muted);
  }

  .trail__sep {
    margin: 0 0.4rem;
  }

  .trail__end {
    color: var(--ink);
    font-weight: 500;
  }

  .key {
    list-style: none;
    margin: var(--space-sm) 0 0;
    padding: 0;
    display: flex;
    gap: var(--space-lg);
    flex-wrap: wrap;
    font-size: var(--fs-caption);
    color: var(--muted);
  }

  .key li {
    display: flex;
    align-items: center;
    gap: 0.4rem;
  }

  .k {
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
    border: 1px solid;
  }

  .k--good {
    background: #e2efe9;
    border-color: #7fb39b;
  }

  .k--mid {
    background: #fbf0d4;
    border-color: #d9b24f;
  }

  .k--high {
    background: #f9e0dd;
    border-color: #d9776c;
  }

  @media (prefers-reduced-motion: reduce) {
    .ball,
    .caption,
    .link,
    .node {
      transition: none;
    }
  }
</style>
