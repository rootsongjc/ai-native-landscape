import fs from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { loadProjectDocuments } from './lib.mjs';

const exec = promisify(execFile);
const argv = process.argv.slice(2);
const snapshotArg = argv.find(arg => arg.startsWith('--readmes='));
const projects = loadProjectDocuments();
const data = JSON.parse(await fs.readFile(new URL('../data/ecosystem.json', import.meta.url), 'utf8'));
const repoLink = /https?:\/\/(?:www\.)?github\.com\/([\w.-]+)\/([\w.-]+)/gi;
const repoKey = (owner, repo) => `${owner}/${repo.replace(/\.git$/i, '')}`.toLowerCase();
const repos = new Map(projects.flatMap(project => {
  const match = project.repo?.match(new RegExp(repoLink.source, 'i'));
  return match ? [[repoKey(match[1], match[2]), project.slug]] : [];
}));

// Fetch only public repository README blobs, in bounded batches. The output is
// a review queue. Neither this command nor the site build publishes candidates.
async function fetchReadmes() {
  const entries = [...repos];
  const results = {};
  const batches = [];
  for (let i = 0; i < entries.length; i += 24) batches.push(entries.slice(i, i + 24));
  async function worker() {
    while (batches.length) {
      const batch = batches.shift();
      const selections = batch.map(([repo], i) => {
        const [owner, name] = repo.split('/').map(part => JSON.stringify(part));
        return `p${i}:repository(owner:${owner},name:${name}){url defaultBranchRef{target{oid}} readme:object(expression:"HEAD:README.md"){... on Blob{text isTruncated}}}`;
      });
      try {
        const {stdout} = await exec('gh', ['api', 'graphql', '-f', `query={${selections.join(' ')}}`], {
          timeout: 45_000, maxBuffer: 16 * 1024 * 1024,
        }).catch(error => {
          // GraphQL can return usable sibling results alongside a missing repo.
          if (error.stdout) return {stdout: error.stdout};
          throw error;
        });
        const {data: response} = JSON.parse(stdout);
        batch.forEach(([, id], i) => { results[id] = response?.[`p${i}`] || null; });
      } catch (error) {
        console.error(`README batch unavailable: ${error.message.split('\n')[0]}`);
        batch.forEach(([, id]) => { results[id] = null; });
      }
    }
  }
  await Promise.all(Array.from({length: 4}, worker));
  return results;
}

const readmes = snapshotArg
  ? JSON.parse(await fs.readFile(snapshotArg.slice('--readmes='.length), 'utf8'))
  : argv.includes('--scan-readmes') ? await fetchReadmes() : null;
const verifiedPairs = new Set(data.relationships.map(edge => [edge.source, edge.target].sort().join('|')));
const verifiedIds = new Set(data.relationships.flatMap(edge => [edge.source, edge.target]));
const candidates = [];
const categories = {};
const readmeStatuses = {read: 0, missingOrUnavailable: 0, truncated: 0, notScanned: 0};
// Named so that an unavailable source can be chased up; a count alone cannot.
const unavailableSources = [];

for (const project of projects) {
  const category = categories[project.category] ||= {total: 0, withEvidence: 0};
  category.total++;
  if (verifiedIds.has(project.slug)) category.withEvidence++;
  if (!readmes || !Object.hasOwn(readmes, project.slug)) {
    readmeStatuses.notScanned++;
    continue;
  }
  const repo = readmes[project.slug];
  const readme = repo?.readme;
  if (readme?.isTruncated) {
    readmeStatuses.truncated++;
    unavailableSources.push({slug: project.slug, repo: project.repo, reason: 'truncated'});
    continue;
  }
  if (typeof readme?.text !== 'string') {
    readmeStatuses.missingOrUnavailable++;
    unavailableSources.push({slug: project.slug, repo: project.repo, reason: 'missing or unavailable'});
    continue;
  }
  readmeStatuses.read++;
  const oid = repo.defaultBranchRef?.target?.oid;
  const sourceUrl = oid && repo.url ? `${repo.url}/blob/${oid}/README.md` : project.repo;
  const hits = new Set();
  for (const match of readme.text.matchAll(repoLink)) {
    const target = repos.get(repoKey(match[1], match[2]));
    if (!target || target === project.slug || verifiedPairs.has([project.slug, target].sort().join('|'))) continue;
    hits.add(target);
  }
  for (const target of [...hits].sort()) candidates.push({source: project.slug, target, sourceUrl});
}
// Uncurated projects by category, so the exception list can be checked against the catalog.
const uncuratedByCategory = {};
for (const project of projects) {
  if (!verifiedIds.has(project.slug)) (uncuratedByCategory[project.category] ||= []).push(project.slug);
}
const projectsWithCandidates = new Set(candidates.flatMap(candidate => [candidate.source, candidate.target]));
console.log(JSON.stringify({
  projects: projects.length,
  withEvidence: verifiedIds.size,
  uncurated: projects.length - verifiedIds.size,
  uncuratedByCategory,
  relationships: data.relationships.length,
  categories,
  readmeStatuses,
  unavailableSources,
  candidateReferences: candidates.length,
  projectsWithCandidates: projectsWithCandidates.size,
  candidates,
}, null, 2));
