// Ecosystem impact of a pull request: a read-only report for the person reviewing it.
//
// Usage:
//   node scripts/ecosystem-impact.mjs --base origin/main --head refs/remotes/pull/head [--number 71] [--dry-run]
//
// A stable project ID is the file name under data/projects and the key in data/ecosystem.json.
// The report lists the projects a change adds, removes or renames, the relationships that
// touch each of them, and the projects in the change that have no curated relationship. The
// last point is information: an added project does not need a relationship.
//
// Nothing here writes to the repository. With --number, the report is kept as one up-to-date
// comment on the pull request. The command fails only when the pull request's ecosystem data
// has an error that `npm run validate` reports as well. It needs no installed dependency.
import { execFile, execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { RELATION_TYPES, validateEcosystem } from '../src/lib/ecosystem.mjs';
import { createGitHubClient, resolveToken } from './github-client.mjs';

export const MARKER = '<!-- landscape-ecosystem-impact -->';
const PROJECT_FILE = /^data\/projects\/(.+)\.(en|zh)\.md$/;
export const slugOf = path => path.match(PROJECT_FILE)?.[1] || null;
const count = (n, noun) => `${n} ${noun}${n === 1 ? '' : 's'}`;
const verb = (n, singular, plural) => n === 1 ? singular : plural;
const ids = (list, limit = 30) => `${list.slice(0, limit).map(id => `\`${id}\``).join(', ')}${list.length > limit ? `, and ${list.length - limit} more` : ''}`;

// The script imports Node.js built-ins and this repository's own files only, so its CI job
// installs nothing. The repository is named by the environment in Actions; a local run reads
// it from the origin remote.
export function repositoryName({ env = process.env, remote = defaultRemote } = {}) {
  if (env.GITHUB_REPOSITORY) return env.GITHUB_REPOSITORY;
  const match = String(remote()).match(/github\.com[/:]([^/:]+\/[^/]+?)(?:\.git)?\/?$/);
  if (!match) throw new Error('GITHUB_REPOSITORY is not set and the origin remote is not a GitHub repository');
  return match[1];
}
const defaultRemote = () => execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' });
export const guideUrl = (repository, branch) => `https://github.com/${repository}/blob/${branch}/docs/ecosystem-maintenance.md`;

// git is called with an argument array and without a shell.
const runGit = args => new Promise((done, failed) => execFile('git', args, { maxBuffer: 64 * 1024 * 1024 }, (error, stdout) => error ? failed(error) : done(stdout)));

// `git diff --name-status -z`: NUL-separated status and path, or status, old path and new path.
export function parseNameStatus(text) {
  const tokens = text.split('\0');
  const changes = [];
  for (let i = 0; i < tokens.length && tokens[i] !== '';) {
    const status = tokens[i++][0];
    const path = tokens[i++];
    changes.push(status === 'R' || status === 'C' ? { status, path: tokens[i++], from: path } : { status, path });
  }
  return changes;
}

// File names under data/projects at a revision, as the set of stable project IDs.
export async function projectSlugsAt(revision, git = runGit) {
  const listing = await git(['ls-tree', '--name-only', '-z', revision, 'data/projects/']);
  return new Set(listing.split('\0').map(slugOf).filter(Boolean));
}

// Added, removed and renamed IDs between two revisions. A rename is what git reports as one:
// a project whose file moved under a new name with its content.
export function catalogChange({ baseSlugs, headSlugs, changes }) {
  // One row per project: its two language files are reported as two renames.
  const renamed = [...new Set(changes.filter(change => change.status === 'R' && slugOf(change.path) && slugOf(change.from))
    .map(change => `${slugOf(change.from)}>${slugOf(change.path)}`))]
    .map(pair => { const [from, to] = pair.split('>'); return { from, to }; })
    .filter(({ from, to }) => baseSlugs.has(from) && headSlugs.has(to));
  const renamedIds = new Set(renamed.flatMap(({ from, to }) => [from, to]));
  const added = [...headSlugs].filter(slug => !baseSlugs.has(slug) && !renamedIds.has(slug)).sort();
  const removed = [...baseSlugs].filter(slug => !headSlugs.has(slug) && !renamedIds.has(slug)).sort();
  return { added, removed, renamed };
}

// A document whose relationships are not an array is invalid. The validator says so; the
// report still has to be written, so the calculations read an empty list then.
const relationships = data => (Array.isArray(data?.relationships) ? data.relationships : []);
const incidentIds = (data, slug) => relationships(data).filter(edge => edge.source === slug || edge.target === slug).map(edge => edge.id);
const sorted = data => [...relationships(data)].sort((a, b) => String(edgeId(a)).localeCompare(String(edgeId(b))));
const edgeId = edge => edge.id ?? '';
// A relationship is carried over a rename when it survives with the same partner and its
// meaning, whatever the edge is called afterwards. Every endpoint goes through the complete
// rename map first, so a relationship between two renamed projects is found as well. An
// undirected relationship may also swap its endpoints.
const carries = (data, edge, renames) => {
  const renamed = slug => renames.get(slug) ?? slug;
  const [source, target] = [edge.source, edge.target].map(renamed);
  return relationships(data).some(candidate => candidate.type === edge.type &&
    ((candidate.source === source && candidate.target === target) ||
      (RELATION_TYPES[edge.type]?.directed === false && candidate.source === target && candidate.target === source)));
};

export function computeImpact({ baseSlugs, headSlugs, changes, baseEcosystem, headEcosystem, validate = validateEcosystem }) {
  const { added, removed, renamed } = catalogChange({ baseSlugs, headSlugs, changes });
  const renamedIds = new Set(renamed.flatMap(({ from, to }) => [from, to]));
  const renames = new Map(renamed.map(({ from, to }) => [from, to]));
  const base = baseEcosystem || { projects: {}, relationships: [] };
  const head = headEcosystem || { projects: {}, relationships: [] };
  // The same validator that `npm run validate` runs, on the pull request's own ecosystem data.
  const errors = [
    ...(headEcosystem ? [] : ['data/ecosystem.json is missing']),
    ...(headEcosystem ? validate(headEcosystem, [...headSlugs].map(slug => ({ slug }))) : []),
  ];
  const mentions = slug => errors.filter(error => error.includes(slug));
  const before = new Map(sorted(base).map(edge => [edge.id, edge]));
  const after = new Map(sorted(head).map(edge => [edge.id, edge]));
  return {
    added: added.map(slug => ({
      slug, relationships: incidentIds(head, slug), capabilities: head.projects?.[slug] || [],
      uncurated: incidentIds(head, slug).length === 0,
    })),
    removed: removed.map(slug => ({
      slug, relationships: incidentIds(base, slug), remaining: incidentIds(head, slug), errors: mentions(slug),
    })),
    renamed: renamed.map(({ from, to }) => ({
      from, to, capabilities: head.projects?.[to] || [],
      relationships: incidentIds(base, from),
      dropped: incidentIds(base, from).filter(id => !carries(head, before.get(id), renames)),
      remaining: incidentIds(head, from), errors: [...mentions(from), ...mentions(to)],
    })),
    // A project whose files changed without being added, removed or renamed, and that has no
    // relationship. Information, like an added project without one.
    edited: [...new Set(changes.filter(change => change.status !== 'D' && change.status !== 'R').map(change => slugOf(change.path)))]
      .filter(slug => slug && headSlugs.has(slug) && !added.includes(slug) && !renamedIds.has(slug) && incidentIds(head, slug).length === 0)
      .sort(),
    edges: {
      added: [...after.keys()].filter(id => !before.has(id)),
      removed: [...before.keys()].filter(id => !after.has(id)),
      changed: [...after.keys()].filter(id => before.has(id) && JSON.stringify(before.get(id)) !== JSON.stringify(after.get(id))),
    },
    ecosystemChanged: JSON.stringify(base) !== JSON.stringify(head),
    errors,
  };
}

const line = (slug, impact) => `- \`${slug}\`: ${count(impact.relationships.length, 'relationship')}${impact.relationships.length ? ` (${ids(impact.relationships)})` : ''}`;

export function renderImpact(impact, { guide = guideUrl(repositoryName(), 'main') } = {}) {
  const nothing = !impact.added.length && !impact.removed.length && !impact.renamed.length;
  const lines = [MARKER, '## Ecosystem impact', ''];
  if (nothing && !impact.ecosystemChanged) lines.push('No project is added, removed or renamed in this pull request, and `data/ecosystem.json` is unchanged.', '');
  if (impact.added.length) {
    lines.push(`### Added projects (${impact.added.length})`, '');
    for (const project of impact.added) {
      lines.push(`${line(project.slug, project)}${project.capabilities.length ? `; capabilities: ${project.capabilities.map(key => `\`${key}\``).join(', ')}` : ''}.` +
        (project.uncurated ? ' No curated relationship yet: this is information, not a problem. Add a relationship only when an official source documents one.' : ''));
    }
    lines.push('');
  }
  if (impact.removed.length) {
    lines.push(`### Removed projects (${impact.removed.length})`, '');
    for (const project of impact.removed) {
      lines.push(`${line(project.slug, project)} in the base revision.${project.remaining.length ? ` ${count(project.remaining.length, 'relationship')} still ${verb(project.remaining.length, 'names', 'name')} it and must be removed with it: ${ids(project.remaining)}.` : ' None remains in the ecosystem data.'}`);
    }
    lines.push('');
  }
  if (impact.renamed.length) {
    lines.push(`### Renamed projects (${impact.renamed.length})`, '');
    for (const project of impact.renamed) {
      const kept = project.relationships.length - project.dropped.length;
      lines.push(`- \`${project.from}\` to \`${project.to}\`: ${count(project.relationships.length, 'relationship')} in the base revision${project.relationships.length ? ` (${ids(project.relationships)})` : ''}. ` +
        `${count(kept, 'relationship')} ${verb(kept, 'names', 'name')} \`${project.to}\` now.` +
        (project.dropped.length ? ` Not carried over: ${ids(project.dropped)}.` : '') +
        (project.remaining.length ? ` ${count(project.remaining.length, 'relationship')} still ${verb(project.remaining.length, 'names', 'name')} \`${project.from}\`: ${ids(project.remaining)}.` : ''));
    }
    lines.push('');
  }
  if (impact.edited.length) {
    lines.push(`### Modified projects without a curated relationship (${impact.edited.length})`, '',
      ...impact.edited.map(slug => `- \`${slug}\`: its files changed and it has no relationship. This is information, not a problem. Add a relationship only when an official source documents one.`), '');
  }
  if (impact.edges.added.length || impact.edges.removed.length || impact.edges.changed.length) {
    lines.push('### Relationships in this change', '',
      `- Added (${impact.edges.added.length}): ${ids(impact.edges.added) || 'none'}`,
      `- Removed (${impact.edges.removed.length}): ${ids(impact.edges.removed) || 'none'}`,
      `- Changed (${impact.edges.changed.length}): ${ids(impact.edges.changed) || 'none'}`, '');
  }
  lines.push(...(impact.errors.length
    ? [`### Validation (${impact.errors.length} ${impact.errors.length === 1 ? 'error' : 'errors'})`, '', ...impact.errors.map(error => `- ${error}`), '',
      'Remove a project together with its ecosystem node and every relationship that names it. A renamed slug is an identity migration: update the file names, the ecosystem project key and every endpoint together.', '']
    : ['Validation: no error in the ecosystem data of this pull request.', '']));
  lines.push(`<sub>Read-only report from the \`ecosystem-impact\` check. It changes no relationship and no verification date. Guide: [ecosystem relationship maintenance](${guide}).</sub>`);
  return lines.join('\n');
}

// One comment per pull request. The earlier report is edited in place, never repeated.
export async function upsertComment(client, { repository, number, body }) {
  const base = `/repos/${repository}/issues/${number}/comments`;
  const mine = [];
  for (let page = 1; page <= 10; page += 1) {
    const response = await client.request(base, { query: { per_page: 100, page } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const comments = response.json();
    mine.push(...comments.filter(comment => comment.body?.includes(MARKER)));
    if (comments.length < 100) break;
  }
  // A comment is addressed by its ID under issues/comments, not under the pull request.
  const byId = id => `/repos/${repository}/issues/comments/${id}`;
  const saved = mine.length
    ? await client.request(byId(mine[0].id), { method: 'PATCH', body: { body } })
    : await client.request(base, { method: 'POST', body: { body } });
  if (!saved.ok) throw new Error(`HTTP ${saved.status}`);
  // Several could exist from before the report was kept to one comment: leave exactly one.
  // A duplicate that could not be removed is named, so that it is not left unnoticed.
  const notRemoved = [];
  for (const extra of mine.slice(1)) {
    const deleted = await client.request(byId(extra.id), { method: 'DELETE' });
    if (!deleted.ok) notRemoved.push(extra.id);
  }
  return { action: mine.length ? 'updated' : 'created', notRemoved };
}

async function readChange({ base, head, git = runGit }) {
  // The fork point, so that a project removed on main after the branch was cut is not blamed on it.
  const fork = (await git(['merge-base', base, head])).trim();
  const [baseSlugs, headSlugs] = await Promise.all([projectSlugsAt(fork, git), projectSlugsAt(head, git)]);
  const changes = parseNameStatus(await git(['diff', '--name-status', '-M', '-z', fork, head, '--', 'data/projects/']));
  const read = async revision => {
    try {
      return JSON.parse(await git(['show', `${revision}:data/ecosystem.json`]));
    } catch {
      return null;
    }
  };
  const [baseEcosystem, headEcosystem] = await Promise.all([read(fork), read(head)]);
  return { baseSlugs, headSlugs, changes, baseEcosystem, headEcosystem };
}

async function main() {
  const { values } = parseArgs({ options: { base: { type: 'string' }, head: { type: 'string' }, number: { type: 'string' }, 'dry-run': { type: 'boolean' } } });
  if (!values.base || !values.head) throw new Error('Pass --base <revision> and --head <revision>');
  const impact = computeImpact(await readChange({ base: values.base, head: values.head }));
  const repository = repositoryName();
  const body = renderImpact(impact, { guide: guideUrl(repository, values.base.replace(/^(origin\/|refs\/heads\/)/, '')) });
  console.log(body);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${body}\n`);
  if (values.number && !values['dry-run']) {
    // A pull request from a fork gives this job a read-only token: the summary above still carries the report.
    try {
      const { action, notRemoved } = await upsertComment(createGitHubClient({ token: resolveToken() }), {
        repository, number: values.number, body,
      });
      console.log(`Comment ${action} on pull request #${values.number}.`);
      if (notRemoved.length) console.log(`::warning::The report is up to date, but ${count(notRemoved.length, 'older comment')} could not be removed: ${notRemoved.join(', ')}.`);
    } catch (error) {
      console.log(`::warning::The report could not be posted as a comment (${error.message.slice(0, 200)}). It is in the job summary.`);
    }
  }
  if (impact.errors.length) {
    for (const error of impact.errors) console.log(`::error::${error}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
