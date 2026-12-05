import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogRepos, coverageReport, coverageSummary, lineAt, pairKey, repoKey, scanReadmes, scanSummary } from './ecosystem-coverage.mjs';
import { RateLimitStopped, createGitHubClient } from './github-client.mjs';

// Invented repositories and API address; the transport answers from a script and nothing reaches the network.
const API = 'https://api.test';
const OID = 'd'.repeat(40);
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const readme = (text, extra = {}) => ({ url: 'https://github.com/acme/tool', defaultBranchRef: { target: { oid: OID } }, readme: { text, isTruncated: false }, ...extra });
const projects = [
  { slug: 'tool', repo: 'https://github.com/acme/tool', category: 'apps' },
  { slug: 'runner', repo: 'https://github.com/ACME/Runner.git', category: 'apps' },
  { slug: 'library', repo: 'https://github.com/acme/library', category: 'platform' },
  { slug: 'solo', repo: 'https://gitlab.com/acme/solo', category: 'platform' },
];
const ecosystem = { relationships: [{ source: 'tool', target: 'runner' }] };
const readmes = {
  tool: { url: 'https://github.com/acme/tool', defaultBranchRef: { target: { oid: OID } }, readme: { text: 'Tool\nBuilt   on https://github.com/ACME/Runner and https://github.com/acme/library.\nSee https://github.com/acme/tool/self and https://github.com/example/uncatalogued.\n', isTruncated: false } },
  runner: { url: 'https://github.com/acme/runner', readme: { text: 'Runner', isTruncated: true } },
  library: null,
  solo: { url: 'https://github.com/acme/solo', readme: null },
};

function github(answer) {
  const queries = [];
  const client = createGitHubClient({ apiBase: API, token: 'secret', wait: async () => {}, transport: async (url, init) => {
    const query = JSON.parse(init.body).query;
    queries.push(query);
    return answer(query, () => {
      const names = [...query.matchAll(/repository\(owner:"([^"]+)",name:"([^"]+)"\)/g)].map(match => [match[1], match[2]]);
      return json(200, { data: Object.fromEntries(names.map(([owner, name], i) => {
        const key = name.toLowerCase();
        return [`p${i}`, Object.hasOwn(readmes, key) ? readmes[key] : readme('x\n', { url: `https://github.com/acme/${key}` })];
      })) });
    });
  } });
  return { queries, client };
}

test('catalog repositories are matched by owner and name, without case, .git or a trailing slash', () => {
  assert.deepEqual([...catalogRepos(projects)], [['acme/tool', 'tool'], ['acme/runner', 'runner'], ['acme/library', 'library']]);
  assert.equal(repoKey('Acme', 'Tool.GIT'), 'acme/tool');
  assert.equal(pairKey('runner', 'tool'), pairKey('tool', 'runner'));
});

test('READMEs are read in bounded batches; a missing repository does not discard its neighbours', async () => {
  const { queries, client } = github((query, ok) => ok());
  const scan = await scanReadmes(catalogRepos(projects), { client, batchSize: 2 });
  assert.equal(queries.length, 2, 'three repositories, two batches');
  assert.match(queries[0], /^\{p0:repository\(owner:"acme",name:"tool"\)\{url defaultBranchRef\{target\{oid\}\} readme:object\(expression:"HEAD:README\.md"\)\{\.\.\. on Blob\{text isTruncated\}\}\} p1:/);
  assert.deepEqual(Object.keys(scan.results).sort(), ['library', 'runner', 'tool']);
  assert.equal(scan.results.library, null);
  assert.deepEqual(scan.failures, []);
  assert.match(queries[1], /^\{p0:repository\(owner:"acme",name:"library"\)/, 'the second batch holds the third repository');
  await scanReadmes(catalogRepos(projects), { client, only: new Set(['library']) });
  assert.equal(queries.length, 3);
  assert.equal((queries[2].match(/repository\(/g) || []).length, 1, 'only the requested projects are read');
  const all = await scanReadmes(catalogRepos(projects), { client, only: new Set() });
  assert.equal(all.results.library, null, 'without a selection every project is read');
  assert.deepEqual(Object.keys(all.results).sort(), ['library', 'runner', 'tool']);
});

test('a batch that fails is named, and a rate limit ends the scan instead of losing READMEs quietly', async () => {
  const failing = github((query, ok) => query.includes('name:"runner"') ? json(502, {}) : ok());
  const scan = await scanReadmes(catalogRepos(projects), { client: failing.client, batchSize: 2 });
  // The first batch (tool and runner) is lost as a whole; the second is still requested and read.
  assert.equal(failing.queries.length, 4, 'two batches; the failed one is tried three times');
  assert.equal(scan.results.tool, null);
  assert.equal(scan.results.runner, null);
  assert.equal(scan.results.library, null, 'this fixture has no README for library, which is a different reason');
  assert.equal(scan.failures.length, 1);
  assert.match(scan.failures[0], /^README batch unavailable: GraphQL query failed: HTTP 502$/);
  const limited = github(() => json(200, { errors: [{ type: 'RATE_LIMITED', message: 'slow down' }] }));
  await assert.rejects(scanReadmes(catalogRepos(projects), { client: limited.client }), RateLimitStopped);
  // Batches read before the limit are not lost with the ones that never ran.
  const later = github((query, ok) => query.includes('name:"tool"') ? ok() : json(200, { errors: [{ type: 'RATE_LIMITED', message: 'slow down' }] }));
  const stopped = await scanReadmes(catalogRepos(projects), { client: later.client, batchSize: 1, concurrency: 1 }).catch(error => error);
  assert.ok(stopped instanceof RateLimitStopped);
  assert.deepEqual(Object.keys(stopped.results), ['tool'], 'the first batch is kept');
  assert.equal(stopped.results.tool.url, 'https://github.com/acme/tool');
  assert.deepEqual(stopped.failures, []);
});

test('raw README references are collected with their line, apart from published relationships', () => {
  const summary = coverageSummary(projects, ecosystem);
  assert.deepEqual(scanSummary(null, projects, catalogRepos(projects), summary.verifiedPairs), {
    scanned: [], candidates: [], unavailableSources: [], readmeStatuses: { read: 0, missingOrUnavailable: 0, truncated: 0, notScanned: 4 },
  });
  const scan = scanSummary(readmes, projects, catalogRepos(projects), summary.verifiedPairs);
  assert.deepEqual(scan.readmeStatuses, { read: 1, missingOrUnavailable: 2, truncated: 1, notScanned: 0 });
  assert.deepEqual(scan.scanned, ['tool', 'runner', 'library', 'solo']);
  assert.deepEqual(scan.unavailableSources, [
    { slug: 'runner', repo: 'https://github.com/ACME/Runner.git', reason: 'truncated' },
    { slug: 'library', repo: 'https://github.com/acme/library', reason: 'missing or unavailable' },
    { slug: 'solo', repo: 'https://gitlab.com/acme/solo', reason: 'missing or unavailable' },
  ], 'an unavailable source is named, project and repository, so that it can be chased up');
  // tool to runner is a published relationship; a self link and a link to an uncatalogued repository are not candidates.
  assert.deepEqual(scan.candidates, [
    { source: 'tool', target: 'library', sourceUrl: `https://github.com/acme/tool/blob/${OID}/README.md`, snippet: 'Built on https://github.com/ACME/Runner and https://github.com/acme/library.' },
  ]);
  assert.equal(lineAt('a\n  x | y  \n', 4), 'x | y', 'a snippet is the line of the link, with its layout whitespace collapsed');
  assert.equal(lineAt('x'.repeat(500), 10).length, 240);
  assert.equal(repoKey('acme', 'Runner.git'), 'acme/runner');
  assert.equal(lineAt('last line without newline', 5), 'last line without newline');
});

test('coverage counts relationships, not capability memberships, and only for listed projects', () => {
  const summary = coverageSummary(projects, { ...ecosystem, projects: { tool: ['x'], solo: ['x'], ghost: ['x'] }, relationships: [...ecosystem.relationships, { source: 'tool', target: 'ghost' }] });
  assert.equal(summary.projects, 4);
  assert.equal(summary.withEvidence, 2, 'tool and runner; solo only has a capability, ghost is not listed');
  assert.equal(summary.uncurated, 2);
  assert.deepEqual(summary.uncuratedSlugs, ['library', 'solo']);
  assert.deepEqual(summary.uncuratedByCategory, { platform: ['library', 'solo'] }, 'a category without an uncurated project has no entry, as in the original report');
  assert.deepEqual(summary.categories, { apps: { total: 2, withEvidence: 2 }, platform: { total: 2, withEvidence: 0 } });
  const report = coverageReport(summary, scanSummary(readmes, projects, catalogRepos(projects), summary.verifiedPairs));
  assert.equal(report.relationships, 2);
  assert.equal(report.candidateReferences, report.candidates.length);
  assert.equal(report.projectsWithCandidates, new Set(report.candidates.flatMap(candidate => [candidate.source, candidate.target])).size);
});
