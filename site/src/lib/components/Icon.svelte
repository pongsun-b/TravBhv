<script>
  /**
   * An IBM Carbon icon (src/lib/icons.js) drawn as inline SVG in the current text colour. Icons are
   * decoration: the control that holds one carries the accessible name.
   *
   * @typedef {{
   *   elem: string,
   *   attrs: { viewBox: string },
   *   content: { elem: string, attrs: Record<string, string | number | undefined> }[],
   *   name: string,
   *   size: number
   * }} CarbonIcon
   */

  /** @type {{ icon: CarbonIcon, size?: number, class?: string }} */
  let { icon, size = icon.size, class: className = undefined } = $props();
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  viewBox={icon.attrs.viewBox}
  width={size}
  height={size}
  fill="currentColor"
  class={className}
  aria-hidden="true"
  focusable="false"
>
  {#each icon.content as node, i (i)}
    {#if node.elem === 'path'}
      <path {...node.attrs} />
    {:else if node.elem === 'circle'}
      <circle {...node.attrs} />
    {:else if node.elem === 'rect'}
      <rect {...node.attrs} />
    {:else if node.elem === 'polygon'}
      <polygon {...node.attrs} />
    {/if}
  {/each}
</svg>
