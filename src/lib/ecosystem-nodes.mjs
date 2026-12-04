// Kept apart from ecosystem.mjs: that module is also loaded in the browser, and this one pulls in the server-side catalog loader.
import { localizedPath, projectIconUrl } from './landscape.mjs';

// Display data for one project in the ecosystem view. `ecosystemData` is data/ecosystem.json.
export function ecosystemNode(project, ecosystemData, avatars, lang) {
  const owner = project.repoSlug?.split('/')[0]?.toLowerCase();
  const avatar = avatars[owner];
  return {
    id: project.slug,
    name: project.name,
    href: localizedPath(`/projects/${project.slug}/`, lang),
    logo: avatar ? `https://avatars.githubusercontent.com/u/${avatar}?s=96&v=4` : projectIconUrl(project),
    capabilities: ecosystemData.projects[project.slug] || [],
  };
}

export function ecosystemNodes(projects, ecosystemData, avatars, lang, ids) {
  return Object.fromEntries(projects.filter(p => ids.has(p.slug) && ecosystemData.projects[p.slug])
    .map(p => [p.slug, ecosystemNode(p, ecosystemData, avatars, lang)]));
}
