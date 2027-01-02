import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyCommit, humanAuthor } from '../src/lib/annual-report-signals.mjs';
import { collectSearchCounts, completeSearchBatch, reportIntegrations, searchBatchCacheKey, toRecord, uniqueReadablesByRepository } from './build-annual-report.mjs';
import { deriveReport } from '../src/lib/annual-report.mjs';

test('annual snapshots keep one record per canonical repository', () => {
  const projects = uniqueReadablesByRepository([
    { project: { slug: 'old-name' }, raw: { facts: { nameWithOwner: 'acme/new-name' } } },
    { project: { slug: 'new-name' }, raw: { facts: { nameWithOwner: 'acme/new-name' } } },
    { project: { slug: 'other' }, raw: { facts: { nameWithOwner: 'acme/other' } } },
  ]);
  assert.deepEqual(projects.map(({ project }) => project.slug), ['new-name', 'other']);
});

test('relationships survive repository aliases without duplicate or self edges', () => {
  const readable = [['old-name', 'new-name'], ['new-name', 'new-name'], ['other', 'other']].map(([slug, name]) => ({
    project: { slug }, raw: { facts: { nameWithOwner: `org/${name}` } },
  }));
  const inputs = [
    ['old-name', 'other', 'directed'], ['other', 'old-name', 'directed'],
    ['old-name', 'other', 'undirected'], ['other', 'new-name', 'undirected'],
    ['old-name', 'new-name', 'directed'], ['old-name', 'missing', 'directed'],
  ].map(([source, target, direction]) => ({ source, target, direction, type: direction }));
  assert.deepEqual(reportIntegrations(inputs, readable, uniqueReadablesByRepository(readable)), {
    relationships: 3, degrees: { 'new-name': 3, other: 3 }, edges: [
      ['new-name', 'other', 'directed'], ['other', 'new-name', 'directed'], ['new-name', 'other', 'undirected'],
    ],
  });
});

test('incomplete search batches are not accepted as complete cache entries', () => {
  assert.equal(completeSearchBatch([{ merged: 1, opened: 2, closed: null }], 1), false);
  assert.equal(completeSearchBatch([{ merged: 1, opened: 2, closed: 3, mergedNodes: [] }], 1), true);
});
test('resumed search batches cannot reuse positional counts for different repositories', () => {
  const original = ['org/first', 'org/second', 'org/third'];
  const resumed = ['org/first', 'org/recovered', 'org/second'];
  const cache = new Map([[searchBatchCacheKey(original), [11, 22, 33]]]);

  assert.deepEqual(cache.get(searchBatchCacheKey([...original])), [11, 22, 33]);
  assert.equal(cache.get(searchBatchCacheKey(resumed)), undefined);
  assert.equal(cache.get(searchBatchCacheKey(['org/first', 'org/third', 'org/second'])), undefined);
});

test('merged PRs are sampled inside the target year and newer releases do not clear the cap', async () => {
  const merged = { createdAt: '2026-06-01T00:00:00Z', mergedAt: '2026-06-01T06:00:00Z' };
  const [counts] = await collectSearchCounts({ request: async (_, { body }) => {
    assert.match(body.query, /repo:org\/repo is:pr is:merged merged:2026-01-01\.\.2026-12-31 sort:updated-desc",first:50/);
    return { ok: true, json: () => ({ data: {
      merged0: { issueCount: 5, nodes: Array(5).fill(merged) },
      opened0: { issueCount: 0 }, closed0: { issueCount: 0 },
    } }) };
  } }, ['org/repo'], 2026);
  const facts = {
    createdAt: '2025-01-01', owner: {}, languages: { edges: [] }, repositoryTopics: { nodes: [] },
    watchers: {}, openIssues: {}, openPullRequests: {}, releases: {
      nodes: [{ publishedAt: '2027-01-01' }, { publishedAt: '2026-12-31' }], pageInfo: { hasNextPage: true },
    },
  };
  const result = toRecord({}, { facts, months: [] }, counts, 2026);
  assert.equal(result.mergeHours, 6);
  assert.equal(result.releases, 1);
  assert.equal(result.releasesCapped, true);
});

const person = { name: 'Ada', email: 'ada@example.com', user: { login: 'ada' } };

test('Devin as a surname is not an agent signature', () => {
  const author = { ...person, name: 'Alex Devin' };
  assert.deepEqual(classifyCommit({ message: 'Fix', author }), []);
  assert.equal(humanAuthor({ author }), 'ada');
  assert.deepEqual(classifyCommit({ message: 'Fix', author: { ...author, user: { login: 'devin-ai-integration[bot]' } } }), ['devin']);
});

test('a company email domain alone does not identify an agent', () => {
  for (const domain of ['anthropic.com', 'cognition.ai', 'factory.ai']) {
    const author = { ...person, email: `ada@${domain}` };
    assert.deepEqual(classifyCommit({ message: 'Fix', author }), []);
    assert.equal(humanAuthor({ author }), 'ada');
  }
});

test('a commit counts as agent-written only when it carries an explicit signature', () => {
  const cases = [
    ['Fix\n\nCo-authored-by: Claude Opus 5.6 <noreply@anthropic.com>', ['claude']],
    ['Fix\n\nAssisted-by: Claude Opus 5.6', ['claude']],
    ['Fix\n\nCo-authored-by: harness (codex/gpt-6-astra) <noreply@iii.dev>', ['codex']],
    ['Fix\n\nCo-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>\nCo-authored-by: Cursor <cursoragent@cursor.com>', ['copilot', 'cursor']],
    ['Fix\n\nAssisted-by: some-local-model', ['other']],
    ['Add Claude and Gemini providers\n\nSupport gpt-6 and Cursor rules', []],
    ['Fix\n\nCo-authored-by: Jean-Claude Martin <jc@example.com>', []],
    ['Bump\n\nCo-authored-by: dependabot[bot] <49699333+dependabot[bot]@users.noreply.github.com>', []],
  ];
  for (const [message, expected] of cases) assert.deepEqual(classifyCommit({ message, author: person }), expected, message);
  assert.deepEqual(classifyCommit({ message: 'Fix', author: { name: 'copilot-swe-agent[bot]', email: 'x@users.noreply.github.com' } }), ['copilot']);
});

test('automation and agents are not counted as people', () => {
  assert.equal(humanAuthor({ author: person }), 'ada');
  for (const login of ['dependabot[bot]', 'actions-user', 'google-ml-automation', 'cloud-ix-copybara', 'k8s-ci-robot', 'kortix-agent']) {
    assert.equal(humanAuthor({ author: { name: 'x', email: 'x', user: { login } } }), null, login);
  }
  for (const login of ['robotdad', 'goranai', 'luciano']) assert.equal(humanAuthor({ author: { name: 'x', email: 'x', user: { login } } }), login);
  assert.equal(humanAuthor({ author: { name: 'Claude', email: 'noreply@anthropic.com' } }), null);
});

const fill = (value) => Array(12).fill(value);
const project = (slug, values = {}) => ({
  slug, name: slug, repo: `o/${slug}`, category: 'tools', subCategory: 'cli', level: 'growing', health: 70, contributors: 5,
  createdAt: '2024-01-01', owner: 'org', language: 'Python', languages: { Python: 1 }, stars: 100, commits: fill(20), previousCommits: 240,
  sampled: fill(10), aiCommits: fill(0), agents: {}, topAuthorShare: 0.2, mergeHours: 1, mergedPullRequests: 0, issuesOpened: 0, issuesClosed: 0,
  releases: 0, agentFiles: [], ...values,
});
const snapshot = (projects) => ({
  year: 2026, projects, departures: [], integrations: { degrees: {} },
  taxonomy: { categories: [{ key: 'tools', name: { en: 'Tools', zh: '工具' }, subCategories: [{ key: 'cli', name: { en: 'CLI', zh: 'CLI' } }] }] },
});

test('the AI-signed share averages projects, so one busy repository cannot set it', () => {
  const { ai } = deriveReport(snapshot([
    project('busy', { sampled: fill(30), aiCommits: fill(30) }),
    project('quiet'),
    project('too-few-commits', { sampled: fill(1), aiCommits: fill(1) }),
  ]));
  assert.deepEqual(ai.monthly[0], { projects: 2, share: 0.5 });
  assert.equal(ai.sampledProjects, 2);
});

test('growth compares established projects only', () => {
  const { momentum, newcomers } = deriveReport(snapshot([
    project('doubled', { commits: fill(40) }),
    project('halved', { commits: fill(10) }),
    project('flat'),
    project('tiny-base', { commits: fill(100), previousCommits: 3 }),
    project('born-this-year', { createdAt: '2026-03-01', commits: fill(100), previousCommits: 0 }),
  ]));
  assert.equal(momentum.established, 3);
  assert.equal(momentum.medianGrowth, 0);
  assert.equal(momentum.rising[0].slug, 'doubled');
  assert.equal(momentum.halved, 1);
  assert.equal(newcomers.count, 1);
});

test('dependence on one account leaves out projects whose authors could not be read', () => {
  const { concentration } = deriveReport(snapshot([project('solo', { topAuthorShare: 0.75 }), project('shared'), project('unknown', { topAuthorShare: null })]));
  assert.equal(concentration.soloShare, 0.5);
});
