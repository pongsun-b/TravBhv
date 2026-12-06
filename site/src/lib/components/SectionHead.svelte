<script>
  import { resolve } from '$app/paths';

  /**
   * A section heading with an optional link to the full page. The .section-head and .more rules are
   * global (src/app.css).
   *
   * @type {{
   *   title: string,
   *   id?: string,
   *   action?: { label: string, href: import('$app/types').Path } | null,
   *   level?: 2 | 3
   * }}
   */
  let { title, id = undefined, action = null, level = 2 } = $props();
</script>

<div class="section-head">
  {#if level === 3}
    <h3 {id}>{title}</h3>
  {:else}
    <h2 {id}>{title}</h2>
  {/if}
  {#if action}
    <a class="more" href={resolve(action.href)}>{action.label}</a>
  {/if}
</div>
