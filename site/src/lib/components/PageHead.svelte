<script>
  /**
   * The page heading, an optional lede and anything the page adds below them. The lede takes a
   * snippet when it holds a link (Publications). The .page-head and .lede rules are global.
   *
   * @type {{
   *   title: string,
   *   lede?: import('svelte').Snippet | string,
   *   children?: import('svelte').Snippet
   * }}
   */
  let { title, lede = undefined, children = undefined } = $props();
</script>

<section class="page-head">
  <div class="wrap">
    <h1>{title}</h1>
    {#if typeof lede === 'string'}
      <p class="lede">{lede}</p>
    {:else if lede}
      <p class="lede">{@render lede()}</p>
    {/if}
    {@render children?.()}
  </div>
</section>
