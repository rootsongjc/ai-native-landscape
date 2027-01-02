// Collects the evidence behind one annual report into data/annual-reports/<year>.json.
//
// The snapshot holds facts per project and no conclusions: every total, share and ranking on
// the report page is derived from it by src/lib/annual-report.mjs at build time.
//
// Calendar-year figures (commits, pull requests, issues, releases, AI co-authorship) come from
// GitHub with explicit date bounds, so a late run gives the same answer. Stars and forks are
// only available as of the moment of collection, which is recorded as `collectedAt`.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createGitHubClient, graphql, mapPool, resolveToken } from './github-client.mjs';
import { getRoot, loadProjects, loadTaxonomy } from './lib.mjs';
import { classifyCommit, humanAuthor, isAutomation, AGENT_FILES } from '../src/lib/annual-report-signals.mjs';

const SAMPLE_PER_MONTH = 30;
const SEARCH_BATCH = 8;
// Fewer commits by people than this cannot show who a project depends on.
const MIN_AUTHORED = 20;
const pad = (value) => String(value).padStart(2, '0');

export function monthRanges(year) {
  return Array.from({ length: 12 }, (_, index) => {
    const last = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
    return [`${year}-${pad(index + 1)}-01T00:00:00Z`, `${year}-${pad(index + 1)}-${last}T23:59:59Z`];
  });
}

const factsQuery = (year) => `query($owner:String!,$name:String!){repository(owner:$owner,name:$name){
  nameWithOwner stargazerCount forkCount createdAt isArchived
  watchers{totalCount} licenseInfo{spdxId} owner{__typename} primaryLanguage{name}
  languages(first:12,orderBy:{field:SIZE,direction:DESC}){edges{size node{name}}}
  repositoryTopics(first:20){nodes{topic{name}}}
  openIssues:issues(states:OPEN){totalCount}
  openPullRequests:pullRequests(states:OPEN){totalCount}
  releases(first:100,orderBy:{field:CREATED_AT,direction:DESC}){nodes{publishedAt} pageInfo{hasNextPage}}
  ${AGENT_FILES.map(({ key, path: file }) => `${key}:object(expression:"HEAD:${file}"){__typename}`).join('\n')}
  defaultBranchRef{target{... on Commit{previous:history(since:"${year - 1}-01-01T00:00:00Z",until:"${year - 1}-12-31T23:59:59Z"){totalCount}}}}
}}`;

const commitsQuery = (year, months) => `query($owner:String!,$name:String!){repository(owner:$owner,name:$name){defaultBranchRef{target{... on Commit{
  ${monthRanges(year).map(([since, until], index) => months.includes(index) ? `m${index}:history(first:${SAMPLE_PER_MONTH},since:"${since}",until:"${until}"){totalCount nodes{message author{name email user{login}}}}` : '').join('\n')}
}}}}}`;

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length ? (sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2) : null;
};

function summarizeMonth(history) {
  const agents = {};
  const authors = {};
  let ai = 0;
  for (const commit of history.nodes) {
    const found = classifyCommit(commit);
    if (found.length) ai += 1;
    for (const key of found) agents[key] = (agents[key] || 0) + 1;
    const author = humanAuthor(commit);
    if (author) authors[author] = (authors[author] || 0) + 1;
  }
  return { commits: history.totalCount, sampled: history.nodes.length, ai, agents, authors };
}

async function collectRepository(client, repo, year) {
  const [owner, name] = repo.split('/');
  const variables = { owner, name };
  const facts = (await graphql(client, factsQuery(year), { variables })).data?.repository;
  if (!facts) return null;

  // A very large history can time out as one query, so a failed request is split by month.
  const readMonths = async (months) => {
    try {
      const payload = await graphql(client, commitsQuery(year, months), { variables });
      const target = payload.data?.repository?.defaultBranchRef?.target;
      if (target && months.every((index) => target[`m${index}`])) return months.map((index) => summarizeMonth(target[`m${index}`]));
      if (payload.data?.repository && !payload.data.repository.defaultBranchRef) return months.map(() => summarizeMonth({ totalCount: 0, nodes: [] }));
    } catch (error) {
      if (error.name === 'RateLimitStopped') throw error;
    }
    if (months.length === 1) throw new Error(`${repo}: commit history for month ${months[0] + 1} could not be read`);
    const half = months.length >> 1;
    return [...await readMonths(months.slice(0, half)), ...await readMonths(months.slice(half))];
  };
  return { facts, months: await readMonths([...Array(12).keys()]) };
}

export function canonicalRepository(project) {
  return project.repo.replace(/^https?:\/\/github\.com\//i, '').replace(/(\.git)?\/*$/, '').toLowerCase();
}

// Resolve aliases using the repository identity returned by GitHub, not the
// catalog URL, which can still point to an old name that redirects.
export function uniqueReadablesByRepository(readable) {
  const selected = new Map();
  for (const item of readable) {
    const repository = item.raw.facts.nameWithOwner.toLowerCase();
    const current = selected.get(repository);
    const basename = repository.split('/').at(-1);
    if (!current || item.project.slug === basename) selected.set(repository, item);
  }
  return [...selected.values()];
}

export function searchBatchCacheKey(repos) {
  // Search results are positional: both batch membership and order matter.
  const digest = createHash('sha256').update(JSON.stringify(repos.map((repo) => repo.toLowerCase()))).digest('hex');
  return `search-batch-v2-${digest}`;
}

export function completeSearchBatch(result, size) {
  return Array.isArray(result) && result.length === size && result.every((entry) =>
    ['merged', 'opened', 'closed'].every((key) => Number.isInteger(entry?.[key]) && entry[key] >= 0)
    && Array.isArray(entry.mergedNodes));
}

export async function collectSearchCounts(client, repos, year) {
  const range = `${year}-01-01..${year}-12-31`;
  const fields = { merged: `is:pr is:merged merged:${range}`, opened: `is:issue created:${range}`, closed: `is:issue closed:${range}` };
  const body = repos.map((repo, index) => Object.entries(fields)
    .map(([key, query]) => {
      const sample = key === 'merged';
      return `${key}${index}:search(type:ISSUE,query:"repo:${repo} ${query}${sample ? ' sort:updated-desc' : ''}",first:${sample ? 50 : 1}){issueCount${sample ? ' nodes{... on PullRequest{createdAt mergedAt}}' : ''}}`;
    }).join('\n')).join('\n');
  const payload = await graphql(client, `{${body}}`);
  return repos.map((_, index) => ({
    ...Object.fromEntries(Object.keys(fields).map((key) => [key, payload.data?.[`${key}${index}`]?.issueCount ?? null])),
    mergedNodes: payload.data?.[`merged${index}`]?.nodes?.filter((node) => node?.mergedAt) ?? null,
  }));
}

export function toRecord(project, raw, counts, year) {
  const { facts, months } = raw;
  const inYear = (value) => String(value || '').startsWith(`${year}-`);
  const releases = facts.releases.nodes.filter((node) => inYear(node.publishedAt)).length;
  const mergeHours = (counts.mergedNodes ?? []).filter((node) => inYear(node.mergedAt))
    .map((node) => (Date.parse(node.mergedAt) - Date.parse(node.createdAt)) / 3600000);
  const authors = {};
  for (const month of months) for (const [key, value] of Object.entries(month.authors)) if (!isAutomation(key)) authors[key] = (authors[key] || 0) + value;
  const authorCounts = Object.values(authors).sort((a, b) => b - a);
  const authored = authorCounts.reduce((sum, value) => sum + value, 0);
  const agents = {};
  for (const month of months) for (const [key, value] of Object.entries(month.agents)) agents[key] = (agents[key] || 0) + value;
  return {
    slug: project.slug,
    name: project.name,
    repo: facts.nameWithOwner,
    category: project.category,
    subCategory: project.subCategory,
    level: project.level,
    health: project.signals?.health ?? null,
    contributors: project.signals?.contributors ?? null,
    createdAt: facts.createdAt.slice(0, 10),
    owner: facts.owner.__typename === 'Organization' ? 'org' : 'user',
    license: facts.licenseInfo?.spdxId || null,
    language: facts.primaryLanguage?.name || null,
    languages: Object.fromEntries(facts.languages.edges.map(({ size, node }) => [node.name, size])),
    topics: facts.repositoryTopics.nodes.map(({ topic }) => topic.name),
    stars: facts.stargazerCount,
    forks: facts.forkCount,
    watchers: facts.watchers.totalCount,
    openIssues: facts.openIssues.totalCount,
    openPullRequests: facts.openPullRequests.totalCount,
    commits: months.map((month) => month.commits),
    previousCommits: facts.defaultBranchRef?.target?.previous?.totalCount ?? null,
    sampled: months.map((month) => month.sampled),
    aiCommits: months.map((month) => month.ai),
    agents,
    sampledAuthors: authorCounts.length,
    topAuthorShare: authored >= MIN_AUTHORED ? Math.round((authorCounts[0] / authored) * 1000) / 1000 : null,
    releases,
    releasesCapped: facts.releases.pageInfo?.hasNextPage === true,
    mergeHours: mergeHours.length >= 5 ? Math.round(median(mergeHours) * 10) / 10 : null,
    mergedPullRequests: counts.merged,
    issuesOpened: counts.opened,
    issuesClosed: counts.closed,
    agentFiles: AGENT_FILES.filter(({ key }) => facts[key]).map(({ key }) => key),
  };
}

export function reportIntegrations(relationships, readable, selected) {
  const slugs = new Map(selected.map(({ project, raw }) => [raw.facts.nameWithOwner.toLowerCase(), project.slug]));
  const aliases = new Map(readable.map(({ project, raw }) => [project.slug, slugs.get(raw.facts.nameWithOwner.toLowerCase())]));
  const seen = new Set();
  const degrees = {};
  const edges = [];
  for (const relationship of relationships) {
    let source = aliases.get(relationship.source);
    let target = aliases.get(relationship.target);
    if (!source || !target || source === target) continue;
    if (relationship.direction === 'undirected' && source > target) [source, target] = [target, source];
    const edge = [source, target, relationship.type];
    const key = JSON.stringify(edge);
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push(edge);
    for (const slug of [source, target]) degrees[slug] = (degrees[slug] || 0) + 1;
  }
  return { relationships: edges.length, degrees, edges };
}

// Catalog facts that change after the year ends are copied too, so an old report never moves.
function catalogContext(readable, selected, year) {
  const read = (file) => JSON.parse(fs.readFileSync(path.join(getRoot(), file), 'utf8'));
  return {
    taxonomy: { categories: loadTaxonomy().categories.map(({ key, name, subcategories }) => ({ key, name, subCategories: subcategories.map((sub) => ({ key: sub.key, name: sub.name })) })) },
    integrations: reportIntegrations(read('data/ecosystem.json').relationships, readable, selected),
    departures: read('data/lifecycle/records.json').filter((record) => record.removedDate?.startsWith(`${year}-`))
      .map(({ slug, name, category, outcome, removedDate }) => ({ slug, name, category, outcome, removedDate })),
  };
}

async function main() {
  const { values } = parseArgs({ options: {
    year: { type: 'string', default: String(new Date().getFullYear() - 1) },
    refresh: { type: 'boolean', default: false },
    concurrency: { type: 'string', default: '6' },
  } });
  const year = Number(values.year);
  const concurrency = Number(values.concurrency);
  if (!Number.isSafeInteger(concurrency) || concurrency < 1) throw new Error('--concurrency must be a positive integer');
  if (!Number.isInteger(year) || year < 2000 || year > 2100) throw new Error('--year must be a four-digit year');
  if (Date.now() < Date.UTC(year + 1, 0, 1)) throw new Error(`${year} is not over yet: collect the report after 31 December, UTC.`);

  const client = createGitHubClient({ token: resolveToken(), timeoutMs: 60000, attempts: 4, backoffMs: 3000, userAgent: 'ai-native-landscape-annual-report' });
  const cacheDir = path.join(getRoot(), 'node_modules/.cache/annual-report', String(year));
  if (values.refresh) fs.rmSync(cacheDir, { recursive: true, force: true });
  fs.mkdirSync(cacheDir, { recursive: true });
  // An interrupted run resumes from the repositories it has already read.
  const cached = async (key, read, isComplete = Boolean) => {
    const file = path.join(cacheDir, `${key.replace('/', '__').toLowerCase()}.json`);
    if (fs.existsSync(file)) {
      const value = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (isComplete(value)) return value;
    }
    const value = await read();
    if (isComplete(value)) fs.writeFileSync(file, JSON.stringify(value));
    return value;
  };

  const projects = loadProjects();
  const failures = [];
  let done = 0;
  const raw = await mapPool(projects, concurrency, async (project) => {
    const repo = canonicalRepository(project);
    try {
      const value = await cached(`repo-v2-${repo}`, () => collectRepository(client, repo, year));
      if (!value) failures.push(`${repo}: repository is not available`);
      return value;
    } catch (error) {
      if (error.name === 'RateLimitStopped') throw error;
      failures.push(error.message);
      return null;
    } finally {
      done += 1;
      if (done % 50 === 0) console.log(`Repositories ${done}/${projects.length}, GraphQL budget left ${client.remaining('graphql')}`);
    }
  });

  const allReadable = projects.map((project, index) => ({ project, raw: raw[index] })).filter((item) => item.raw);
  const readable = uniqueReadablesByRepository(allReadable);
  const batches = Array.from({ length: Math.ceil(readable.length / SEARCH_BATCH) }, (_, index) => readable.slice(index * SEARCH_BATCH, (index + 1) * SEARCH_BATCH));
  const counts = (await mapPool(batches, 3, async (batch, index) => {
    const repos = batch.map((item) => item.raw.facts.nameWithOwner);
    if (index % 20 === 0) console.log(`Pull request and issue counts ${index * SEARCH_BATCH}/${readable.length}`);
    const isComplete = (result) => completeSearchBatch(result, repos.length);
    const result = await cached(searchBatchCacheKey(repos), () => collectSearchCounts(client, repos, year), isComplete);
    if (!isComplete(result)) failures.push(`search counts missing near ${repos[0]}`);
    return result;
  })).flat();

  const snapshot = {
    year,
    period: [`${year}-01-01`, `${year}-12-31`],
    collectedAt: new Date().toISOString().slice(0, 10),
    samplePerMonth: SAMPLE_PER_MONTH,
    unavailable: failures,
    ...catalogContext(allReadable, readable, year),
    projects: readable.map((item, index) => toRecord(item.project, item.raw, counts[index], year)).sort((a, b) => a.slug.localeCompare(b.slug)),
  };
  // One project per line: a later correction stays readable in a diff.
  const { projects: records, integrations, ...header } = snapshot;
  const file = path.join(getRoot(), 'data/annual-reports', `${year}.json`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(header, null, 2).slice(0, -2)},\n  "integrations": ${JSON.stringify(integrations)},\n  "projects": [\n${records.map((record) => `    ${JSON.stringify(record)}`).join(',\n')}\n  ]\n}\n`);
  console.log(`Wrote ${path.relative(getRoot(), file)}: ${records.length} of ${projects.length} projects, ${client.requests} requests.`);
  if (failures.length) console.warn(`Not collected:\n- ${failures.join('\n- ')}`);
}

if (process.argv[1] && import.meta.url === new URL(process.argv[1], 'file:').href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
