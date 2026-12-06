<script>
  /**
   * "On this page": one link per section. Place it directly after PageHead, and feed it from the
   * same array that sets the h2 ids, so the list and the headings stay in step. The .toc rules are
   * global.
   *
   * @type {{ items: { id: string, label: string }[] }}
   */
  let { items } = $props();
</script>

<nav class="toc" aria-labelledby="toc-title">
  <div class="wrap">
    <h2 id="toc-title">On this page</h2>
    <ul>
      {#each items as item (item.id)}
        <li><a href="#{item.id}">{item.label}</a></li>
      {/each}
    </ul>
  </div>
</nav>
