import { error } from '@sveltejs/kit';
import { projectPages, projectBySlug } from '#lib/data/projects.js';

/** Enumerate every project so each one is prerendered to its own folder. */
export const entries = () => projectPages.map((project) => ({ slug: project.slug }));

export function load({ params }) {
  const project = projectBySlug(params.slug);
  if (!project) error(404, 'That project does not exist.');
  return { project };
}
