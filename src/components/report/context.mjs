import { deriveReport } from '../../lib/annual-report.mjs';
import { formatters, formatMeasure, REPORT_UI } from '../../lib/annual-report-ui.mjs';
import { localizedPath, SITE } from '../../lib/landscape.mjs';

const snapshots = import.meta.glob('../../../data/annual-reports/*.json', { import: 'default' });
const copies = import.meta.glob('../../../data/annual-reports/*.copy.mjs', { import: 'default' });
const years = Object.keys(snapshots).map((file) => file.match(/(\d{4})\.json$/)[1]).sort();
const derived = new Map();

export const reportYears = () => years;

export function loadReport(year) {
  if (!derived.has(year)) {
    derived.set(year, snapshots[`../../../data/annual-reports/${year}.json`]().then(deriveReport));
  }
  return derived.get(year);
}

export const CHAPTERS = ['surge', 'newcomers', 'authorship', 'readers', 'languages', 'gravity', 'hubs', 'dependence', 'rankings', 'explorer', 'departures', 'watchlist', 'method'];

export async function reportContext(year, lang, { print = false } = {}) {
  const r = await loadReport(year);
  const loadCopy = copies[`../../../data/annual-reports/${year}.copy.mjs`];
  if (!loadCopy) throw new Error(`data/annual-reports/${year}.copy.mjs is missing. Write this edition's text before building the page.`);
  const f = formatters(lang);
  const categoryNames = Object.fromEntries(r.categories.map(({ key, name }) => [key, name[lang]]));
  const bySlug = new Map(r.projects.map((project) => [project.slug, project]));
  return {
    r, f, lang, print, categoryNames, bySlug,
    t: REPORT_UI[lang],
    c: (await loadCopy())(r, f, lang),
    measure: (key, value) => formatMeasure(key, value, f),
    href: (slug) => `${print ? SITE.url.replace(/\/$/, '') : ''}${localizedPath(`/projects/${slug}/`, lang)}`,
    pdf: `/reports/${year}/ai-native-landscape-${year}-${lang}.pdf`,
  };
}

// What the browser needs to draw tooltips, rankings and the explorer.
export const publicProject = (project) => ({
  slug: project.slug, name: project.name, repo: project.repo, category: project.category, language: project.language, createdAt: project.createdAt,
  stars: project.stars, forks: project.forks, contributors: project.contributors, health: project.health, ageDays: project.ageDays,
  starsPerDay: Number(project.starsPerDay.toFixed(3)), commits: project.commits, commitsTotal: project.commitsTotal, previousCommits: project.previousCommits,
  mergedPullRequests: project.mergedPullRequests, mergeHours: project.mergeHours,
  aiShare: project.aiShare === null ? null : Number(project.aiShare.toFixed(4)), topAuthorShare: project.topAuthorShare,
  connections: project.connections, agentFiles: project.agentFiles,
});
