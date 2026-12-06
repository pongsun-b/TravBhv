<script>
  import { resolve } from '$app/paths';
  import { labWork } from '#lib/data/site.js';

  /**
   * The group's research areas from labWork. Two columns on a wide page; `stack` keeps one column
   * (Research, beside the diagram). The .work rules are global.
   *
   * @type {{ stack?: boolean }}
   */
  let { stack = false } = $props();
</script>

<ul class="work" class:work--stack={stack}>
  {#each labWork as line (line.id)}
    <li>
      <h3>
        {#if line.href}
          <a href={resolve(line.href)}>{line.title}</a>
        {:else}
          {line.title}
        {/if}
      </h3>
      <p>{line.summary}</p>
    </li>
  {/each}
</ul>
