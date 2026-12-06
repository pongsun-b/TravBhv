/**
 * Moves the node to the end of `document.body` while the component is mounted, and removes it when
 * the component is destroyed. A fixed-position element needs this: `main` is a size container, which
 * makes it the containing block for fixed descendants, so a fixed strip inside it would position
 * against `main` instead of the window.
 *
 * @type {import('svelte/action').Action<HTMLElement>}
 */
export function portal(node) {
  document.body.appendChild(node);
  return {
    destroy() {
      node.remove();
    }
  };
}
