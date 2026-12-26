import { RenderMode, ServerRoute } from '@angular/ssr';
import { loadBuildContent } from './core/cms/build-content-store';
import { INSIGHTS } from './core/content';
import { PROJECTS } from './core/data';

/** Projects and articles are added in the panel, so ask for the saved ones. */
const slugs = async (collection: string, shipped: { slug: string }[]) => {
  const saved = (await loadBuildContent()).collections[collection] as { slug: string }[] | undefined;
  return (saved ?? shipped).map(({ slug }) => ({ slug }));
};

/** Every public page is written as HTML during the build; the admin panel stays a browser app. */
export const serverRoutes: ServerRoute[] = [
  { path: 'admin', renderMode: RenderMode.Client },
  { path: 'admin/**', renderMode: RenderMode.Client },
  { path: 'projects/:slug', renderMode: RenderMode.Prerender, getPrerenderParams: () => slugs('projects', PROJECTS) },
  { path: 'insights/:slug', renderMode: RenderMode.Prerender, getPrerenderParams: () => slugs('insights', INSIGHTS) },
  { path: '**', renderMode: RenderMode.Prerender },
];
