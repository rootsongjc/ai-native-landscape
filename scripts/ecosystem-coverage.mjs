// Catalog coverage and the README reference scan.
//
// Usage:
//   node scripts/ecosystem-coverage.mjs                       offline summary, no network
//   node scripts/ecosystem-coverage.mjs --scan-readmes         also read the official README of every project
//   node scripts/ecosystem-coverage.mjs --scan-readmes --only a,b,c   read those READMEs only
//
// The scan collects links between exact catalog repositories from official Markdown READMEs.
// Its output is a review queue: a direct repository link can be a dependency clue, comparison,
// credit or mention. Neither this command nor the site build publishes a candidate.
import fs from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { loadProjectDocuments } from './lib.mjs';
import { createGitHubClient, graphql, RateLimitStopped, resolveToken } from './github-client.mjs';

// A repository name may hold dots, but a sentence does not end in one: ".../library." names library.
export const repoLink = /https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w-]+(?:\.[\w-]+)*)/gi;
export const repoKey = (owner, repo) => `${owner}/${repo.replace(/\.git$/i, '')}`.toLowerCase();
export const loadEcosystem = async () => JSON.parse(await fs.readFile(new URL('../data/ecosystem.json', import.meta.url), 'utf8'));

export const catalogRepos = (projects) => new Map(projects.flatMap(project => {
  const match = project.repo?.match(new RegExp(repoLink.source, 'i'));
  return match ? [[repoKey(match[1], match[2]), project.slug]] : [];
}));

// Reads public repository README blobs in bounded batches through one client. `only` limits
// the scan to the given slugs. A repository that cannot be read is returned as null and named
// in `failures`, so that an unavailable source can be chased up. A missing repository inside a
// batch does not discard its neighbours.
export async function scanReadmes(repos, { client, only = null, batchSize = 24, concurrency = 4 } = {}) {
  // An empty selection means every project, so that a scan without --only still reads the catalog.
  const scoped = only?.size ? only : null;
  const entries = [...repos].filter(([, slug]) => !scoped || scoped.has(slug));
  const results = {};
  const failures = [];
  const batches = [];
  for (let i = 0; i < entries.length; i += batchSize) batches.push(entries.slice(i, i + batchSize));
  let cursor = 0;
  let stopped = null;
  await Promise.all(Array.from({ length: Math.min(concurrency, batches.length) }, async () => {
    // No batch is started after a rate limit; the ones in flight finish.
    while (stopped === null) {
      const index = cursor++;
      if (index >= batches.length) return;
      const batch = batches[index];
      const selections = batch.map(([repo], i) => {
        const [owner, name] = repo.split('/').map(part => JSON.stringify(part));
        return `p${i}:repository(owner:${owner},name:${name}){url defaultBranchRef{target{oid}} readme:object(expression:"HEAD:README.md"){... on Blob{text isTruncated}}}`;
      });
      try {
        const response = await graphql(client, `{${selections.join(' ')}}`);
        batch.forEach(([, slug], i) => { results[slug] = response.data?.[`p${i}`] || null; });
      } catch (error) {
        if (!(error instanceof RateLimitStopped)) {
          failures.push(`README batch unavailable: ${error.message.split('\n')[0]}`);
          for (const [, slug] of batch) results[slug] = null;
          continue;
        }
        stopped = error;
        cursor = batches.length;
      }
    }
  }));
  if (stopped) {
    // What was read before the limit is kept for the caller's partial report. Projects without
    // a result stay unscanned; they are not missing READMEs.
    stopped.results = results;
    stopped.failures = failures;
    throw stopped;
  }
  return { results, failures };
}

export const pairKey = (a, b) => [a, b].sort().join('|');

// The line of the README that carries the link, for a reviewer to see the context of a reference.
export function lineAt(text, index, length = 240) {
  const start = text.lastIndexOf('\n', index - 1) + 1;
  const end = text.indexOf('\n', index);
  return text.slice(start, end === -1 ? undefined : end).replace(/\s+/g, ' ').trim().slice(0, length);
}

// Separates raw README references from published graph data: a pair that already has a
// relationship is never a candidate.
export function scanSummary(readmes, projects, repos, verifiedPairs) {
  const candidates = [];
  const readmeStatuses = { read: 0, missingOrUnavailable: 0, truncated: 0, notScanned: 0 };
  const unavailableSources = [];
  const scanned = [];
  for (const project of projects) {
    if (!readmes || !Object.hasOwn(readmes, project.slug)) {
      readmeStatuses.notScanned++;
      continue;
    }
    scanned.push(project.slug);
    const repo = readmes[project.slug];
    const readme = repo?.readme;
    if (readme?.isTruncated) {
      readmeStatuses.truncated++;
      unavailableSources.push({ slug: project.slug, repo: project.repo, reason: 'truncated' });
      continue;
    }
    if (typeof readme?.text !== 'string') {
      readmeStatuses.missingOrUnavailable++;
      unavailableSources.push({ slug: project.slug, repo: project.repo, reason: 'missing or unavailable' });
      continue;
    }
    readmeStatuses.read++;
    const oid = repo.defaultBranchRef?.target?.oid;
    const sourceUrl = oid && repo.url ? `${repo.url}/blob/${oid}/README.md` : project.repo;
    const hits = new Map();
    for (const match of readme.text.matchAll(repoLink)) {
      const target = repos.get(repoKey(match[1], match[2]));
      if (!target || target === project.slug || verifiedPairs.has(pairKey(project.slug, target))) continue;
      if (!hits.has(target)) hits.set(target, lineAt(readme.text, match.index));
    }
    for (const [target, snippet] of [...hits].sort()) candidates.push({ source: project.slug, target, sourceUrl, snippet });
  }
  return { scanned, candidates, readmeStatuses, unavailableSources };
}

// Offline counts: the catalog against the curated relationships.
export function coverageSummary(projects, data) {
  const verifiedPairs = new Set(data.relationships.map(edge => pairKey(edge.source, edge.target)));
  const linked = new Set(data.relationships.flatMap(edge => [edge.source, edge.target]));
  // A relationship that names an ID outside the catalog is not coverage; validation rejects it.
  const listed = new Set(projects.map(project => project.slug));
  const verifiedIds = new Set([...linked].filter(id => listed.has(id)));
  const categories = {};
  const uncuratedByCategory = {};
  for (const project of projects) {
    const category = categories[project.category] ||= { total: 0, withEvidence: 0 };
    category.total++;
    if (verifiedIds.has(project.slug)) category.withEvidence++;
    else (uncuratedByCategory[project.category] ||= []).push(project.slug);
  }
  return {
    projects: projects.length,
    withEvidence: verifiedIds.size,
    uncurated: projects.length - verifiedIds.size,
    uncuratedByCategory,
    uncuratedSlugs: Object.values(uncuratedByCategory).flat(),
    relationships: data.relationships.length,
    categories,
    verifiedIds,
    verifiedPairs,
  };
}

export function coverageReport(summary, scan) {
  const projectsWithCandidates = new Set(scan.candidates.flatMap(candidate => [candidate.source, candidate.target]));
  return {
    projects: summary.projects,
    withEvidence: summary.withEvidence,
    uncurated: summary.uncurated,
    uncuratedByCategory: summary.uncuratedByCategory,
    relationships: summary.relationships,
    categories: summary.categories,
    readmeStatuses: scan.readmeStatuses,
    unavailableSources: scan.unavailableSources,
    candidateReferences: scan.candidates.length,
    projectsWithCandidates: projectsWithCandidates.size,
    candidates: scan.candidates,
  };
}

async function main() {
  const { values } = parseArgs({ options: { 'scan-readmes': { type: 'boolean' }, readmes: { type: 'string' }, only: { type: 'string' } } });
  const projects = loadProjectDocuments();
  const summary = coverageSummary(projects, await loadEcosystem());
  let readmes = null;
  if (values.readmes) readmes = JSON.parse(await fs.readFile(values.readmes, 'utf8'));
  else if (values['scan-readmes']) {
    const only = new Set((values.only || '').split(',').map(slug => slug.trim()).filter(Boolean));
    for (const slug of only) if (!projects.some(project => project.slug === slug)) throw new Error(`--only: ${slug} is not in the catalog`);
    readmes = (await scanReadmes(catalogRepos(projects), { client: createGitHubClient({ token: resolveToken() }), only })).results;
  }
  console.log(JSON.stringify(coverageReport(summary, scanSummary(readmes, projects, catalogRepos(projects), summary.verifiedPairs)), null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
