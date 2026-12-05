import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CANDIDATE_QUEUE, MAX_AGE_DAYS, REPORT_LABEL, REPORT_TITLE, addedSince, buildReport, candidateQueue, checkLivePages, checkPinnedEvidence,
  classifyFile, classifyPage, evidenceEntries, fitIssueBody, isActionable, isDay, issueBody, parseEvidenceUrl, quoteOnLine, quotedText,
  readCandidateQueue, renderReport, staleEvidence, upsertReportIssue,
} from './ecosystem-maintenance.mjs';
import { coverageSummary } from './ecosystem-coverage.mjs';
import { RateLimitStopped, createGitHubClient, createRequester } from './github-client.mjs';

// Every repository, page and API address below is invented. Nothing reaches the network: the
// transport answers from a script, and the API base is not the real one.
const API = 'https://api.test';
const COMMIT = 'a'.repeat(40);
const pinned = (repo, path, line) => `https://github.com/acme/${repo}/blob/${COMMIT}/${path}#L${line}`;
const quote = text => ({ en: `The project README states: “${text}”`, zh: `项目 README 原文：“${text}”` });
const json = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
const file = (text, status = 200) => status === 200
  ? json(200, { encoding: 'base64', content: Buffer.from(text).toString('base64') })
  : json(status, { message: 'Not Found' });
const instant = { wait: async () => {} };
const timeout = () => new DOMException('The operation was aborted due to timeout', 'TimeoutError');

const ecosystem = {
  version: 1,
  capabilities: { runtime: { en: 'Runtime', zh: '运行时' } },
  projects: { tool: ['runtime'], runner: ['runtime'], library: ['runtime'], solo: ['runtime'] },
  relationships: [
    { id: 'tool-runner', source: 'tool', target: 'runner', evidence: [
      { url: pinned('tool', 'README.md', 3), summary: quote('Runs on Runner'), verifiedOn: '2026-10-01' },
      { url: pinned('tool', 'docs/guide.md', 5), summary: quote('Needs Runner 2.x or later'), verifiedOn: '2026-08-15' },
      { url: 'https://docs.example.test/runner/integrations', summary: quote('Tool is supported'), verifiedOn: '2026-10-01' },
    ] },
    { id: 'tool-library', source: 'tool', target: 'library', evidence: [{ url: pinned('tool', 'README.md', 7), summary: quote('Library is optional'), verifiedOn: '2026-11-30' }] },
    { id: 'runner-solo', source: 'runner', target: 'solo', evidence: [{ url: 'https://docs.example.test/old/page', summary: quote('Solo'), verifiedOn: '2026-11-01' }] },
  ],
};
const projects = [
  { slug: 'tool', repo: 'https://github.com/acme/tool', category: 'apps' },
  { slug: 'runner', repo: 'https://github.com/acme/runner', category: 'apps' },
  { slug: 'library', repo: 'https://github.com/acme/library', category: 'platform' },
  { slug: 'solo', repo: 'https://github.com/acme/solo', category: 'platform' },
  { slug: 'fresh', repo: 'https://github.com/Acme/Fresh', category: 'apps' },
];
// Line 3 of the first file confirms the first quote, line 7 the second; line 5 of the guide the third.
const contents = {
  'acme/tool/README.md': 'Tool\n\nRuns   on Runner\nmore\n\n\nLibrary is optional\n',
  'acme/tool/docs/guide.md': 'a\nb\nc\nd\nNeeds Runner 2.x or later\n',
};
// A scripted GitHub. `answers` maps "METHOD pathname" (with or without its query) to a Response,
// a function, or an Error to throw. A file under /contents/ that is not listed resolves to its text.
function scripted(answers = {}, fallback = null) {
  const calls = [];
  const transport = async (url, init = {}) => {
    const key = `${init.method || 'GET'} ${url.pathname}`;
    calls.push({ url: new URL(url), init });
    const answer = answers[`${key}${url.search}`] ?? answers[key];
    if (answer !== undefined) {
      if (answer instanceof Error) throw answer;
      // A Response body can be read once, as on the wire: each attempt gets its own copy.
      return typeof answer === 'function' ? answer(url, init) : answer.clone();
    }
    if (fallback) return fallback(url, init);
    // A file under /contents/ that is not listed resolves to its text above, or to a single line.
    if (url.pathname.includes('/contents/')) return file(contents[decodeURIComponent(url.pathname.replace('/repos/', '').replace('/contents/', '/'))] ?? 'x\n');
    throw new Error(`Unexpected request: ${key}${url.search}`);
  };
  const client = createGitHubClient({ apiBase: API, token: 'secret', transport, ...instant });
  return { calls, transport, client };
}
const graphqlFor = readmes => async (url, init) => {
  const names = [...JSON.parse(init.body).query.matchAll(/name:"([^"]+)"/g)].map(match => match[1]);
  return json(200, { data: Object.fromEntries(names.map((name, i) => [`p${i}`, readmes[name] === null ? null : {
    url: `https://github.com/acme/${name}`, defaultBranchRef: { target: { oid: COMMIT } }, readme: { text: readmes[name] ?? 'x\n', isTruncated: false },
  }])) });
};
const history = (added, shallow = 'false') => async args => args[0] === 'rev-parse' ? `${shallow}\n` : added;
const noNetworkPages = () => createRequester({ ...instant, transport: async () => new Response('<html></html>') });

test('an evidence URL is pinned to a file at a commit with a line, or it is a live page', () => {
  assert.deepEqual(parseEvidenceUrl(`https://github.com/acme/tool/blob/${COMMIT}/docs/a%20b.md#L12`), { kind: 'pinned', owner: 'acme', repo: 'tool', commit: COMMIT, line: 12, path: 'docs/a b.md' });
  for (const url of ['https://github.com/acme/tool/blob/main/README.md#L3', 'https://github.com/acme/tool/blob/abc123/README.md#L3', 'https://github.com/acme/tool#L3', 'https://docs.example.test/a#L3', undefined]) {
    assert.deepEqual(parseEvidenceUrl(url), { kind: 'live' }, String(url));
  }
});

test('the quote is read from the summary and matched on the cited line, ignoring layout only', () => {
  assert.equal(quotedText(quote('Needs Runner')), 'Needs Runner');
  assert.equal(quotedText({ zh: '来源：“备用”' }), '备用', 'the Chinese summary is the fallback');
  assert.equal(quotedText({ en: 'Koordinator deploys HAMi-core.', zh: 'Koordinator 部署 HAMi-core。' }), null, 'a paraphrase has no quote');
  assert.equal(quoteOnLine('Runs   on Runner\n', 'Runs on Runner'), true, 'whitespace does not matter');
  assert.equal(quoteOnLine('it runs on Runner today', 'runs on Runner'), true, 'a part of the line is enough');
  assert.equal(quoteOnLine('Runs on Worker', 'Runs on Runner'), false, 'the words do');
  assert.equal(quoteOnLine('use Runner, then Library', 'use Runner … then Library'), true, 'an elided quote');
  assert.equal(quoteOnLine('use Runner, then Library', 'use Runner ... then Library'), true);
  assert.equal(quoteOnLine('use Runner', 'use Runner … then Library'), false);
  assert.equal(quoteOnLine('Library uses Runner', 'Runner … Library'), false, 'the parts must stand in the order of the quote');
  assert.equal(quoteOnLine('Runner 2, then Library 3', 'Runner … then Library'), true);
});

test('a status classifies as ok, gone, transient or blocked, and only 404 and 410 mean gone', () => {
  assert.deepEqual([200, 204, 301, 302].map(classifyPage), ['ok', 'ok', 'ok', 'ok']);
  assert.deepEqual([404, 410].map(classifyPage), ['gone', 'gone']);
  assert.deepEqual([403, 429, 0, 500, 502, 503, 504].map(classifyPage), Array(7).fill('transient'));
  assert.deepEqual([401, 402, 418, 422].map(classifyPage), Array(4).fill('blocked'));
  assert.deepEqual([200, 404, 410, 403, 429, 0, 503, 401].map(classifyFile), ['ok', 'unavailable', 'unavailable', 'transient', 'transient', 'transient', 'transient', 'blocked']);
});

test('pinned evidence is checked once per shared file and classified', async () => {
  const { calls, client } = scripted({
    [`GET /repos/acme/library/contents/README.md?ref=${COMMIT}`]: file('', 404),
    [`GET /repos/acme/runner/contents/README.md?ref=${COMMIT}`]: file('', 410),
    [`GET /repos/acme/solo/contents/README.md?ref=${COMMIT}`]: file('', 403),
    [`GET /repos/acme/gone/contents/README.md?ref=${COMMIT}`]: timeout(),
    [`GET /repos/acme/odd/contents/README.md?ref=${COMMIT}`]: json(422, { message: 'No commit found for SHA' }),
  });
  const data = structuredClone(ecosystem);
  data.projects = { ...data.projects, moved: [], missing: [], unavailable: [], retired: [], transient: [], blocked: [], timeout: [], paraphrase: [], shared: [] };
  const edge = (id, path, line, summary = quote('x')) => ({ id, source: 'tool', target: id, evidence: [{ url: pinned('tool', path, line), summary, verifiedOn: '2026-11-01' }] });
  data.relationships.push(
    edge('missing', 'README.md', 2),                                   // line 2 is blank, and the quote is nowhere in the file
    edge('moved', 'README.md', 4, quote('Library is optional')),      // it stands on line 7
    { ...edge('unavailable', 'README.md', 1), evidence: [{ url: pinned('library', 'README.md', 1), summary: quote('x'), verifiedOn: '2026-11-01' }] },
    { ...edge('retired', 'README.md', 1), evidence: [{ url: pinned('runner', 'README.md', 1), summary: quote('x'), verifiedOn: '2026-11-01' }] },
    { ...edge('transient', 'README.md', 1), evidence: [{ url: pinned('solo', 'README.md', 1), summary: quote('x'), verifiedOn: '2026-11-01' }] },
    { ...edge('timeout', 'README.md', 1), evidence: [{ url: pinned('gone', 'README.md', 1), summary: quote('x'), verifiedOn: '2026-11-01' }] },
    { ...edge('blocked', 'README.md', 1), evidence: [{ url: pinned('odd', 'README.md', 1), summary: quote('x'), verifiedOn: '2026-11-01' }] },
    edge('paraphrase', 'README.md', 3, { en: 'It runs on Runner.', zh: '它运行在 Runner 上。' }),
    edge('shared', 'README.md', 7, quote('Library is optional')),      // a second entry on a file that is already checked
    edge('beyond', 'README.md', 999, quote('past the end')),             // a line the file does not have
  );
  const result = await checkPinnedEvidence(evidenceEntries(data), client);
  assert.equal(result.total, 13, 'five entries share two files of acme/tool');
  assert.equal(result.files, 7, 'seven distinct files are queued');
  assert.equal(calls.length, 11, 'each file once, plus two retries for the 403 and two for the timeout');
  assert.equal(new Set(calls.map(call => call.url.pathname)).size, 7, 'no file is fetched twice');
  assert.deepEqual(result.counts, { confirmed: 4, moved: 1, missing: 2, unavailable: 2, transient: 2, blocked: 1, unquoted: 1 });
  assert.equal(result.stopped, null);
  const byRelationship = Object.fromEntries(result.items.map(item => [item.relationship, item]));
  assert.equal(byRelationship.moved.detail, 'the quote now stands on line 7');
  assert.equal(byRelationship.missing.detail, 'not in the file; line 2 reads: (empty line)');
  assert.equal(byRelationship.beyond.detail, 'not in the file; line 999 reads: (empty line)', 'a line beyond the file is reported, not thrown');
  assert.equal(byRelationship.unavailable.detail, 'HTTP 404');
  assert.equal(byRelationship.retired.detail, 'HTTP 410');
  assert.equal(byRelationship.transient.detail, 'HTTP 403');
  assert.equal(byRelationship.timeout.detail, 'timeout');
  assert.equal(byRelationship.blocked.detail, 'HTTP 422');
  assert.equal(byRelationship['tool-runner'].status, 'confirmed');
  assert.equal(byRelationship.shared.status, 'confirmed');
  assert.ok(result.items.every(item => !('quote' in item) && !('summary' in item)), 'the report repeats no quote');
});

test('live pages are requested with bounded retries and classified', async () => {
  const outcomes = { ok: 200, moved: 302, gone: 404, retired: 410, forbidden: 403, limited: 429, broken: 503, blocked: 401 };
  const pages = await checkLivePages(Object.keys(outcomes).map(name => `https://docs.example.test/${name}`), { get: async url => ({ status: outcomes[url.split('/').pop()] }) });
  assert.deepEqual(pages.items.map(item => item.status), ['ok', 'ok', 'gone', 'gone', 'transient', 'transient', 'transient', 'blocked']);
  assert.deepEqual(pages.counts, { ok: 2, gone: 2, transient: 3, blocked: 1 });
  // A retry that succeeds is ok, through the real requester with a scripted transport.
  let attempts = 0;
  const requester = createRequester({ ...instant, transport: async () => new Response('<html></html>', { status: ++attempts === 1 ? 503 : 200 }) });
  const live = await checkLivePages(['https://docs.example.test/flaky', 'https://docs.example.test/flaky'], { get: url => requester.request(url) });
  assert.equal(live.total, 1, 'a page quoted twice is requested once');
  assert.equal(live.counts.ok, 1);
  assert.equal(attempts, 2);
  attempts = 0;
  const timingOut = createRequester({ ...instant, attempts: 2, transport: async () => { attempts++; throw timeout(); } });
  const slow = await checkLivePages(['https://docs.example.test/slow'], { get: url => timingOut.request(url) });
  assert.deepEqual(slow.items, [{ url: 'https://docs.example.test/slow', status: 'transient', detail: 'timeout' }]);
  assert.equal(attempts, 2, 'a timeout is retried once and then reported, never called gone');
});

test('a rate-limit answer stops the run cleanly with a partial report', async () => {
  let fileRequests = 0;
  const { calls, client } = scripted({}, () => {
    fileRequests++;
    return fileRequests === 2
      ? json(403, { message: 'API rate limit exceeded' }, { 'x-ratelimit-limit': '1000', 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1796434780' })
      : file('x\n');
  });
  const oneFileEach = ['first', 'second', 'third', 'fourth'].map(repo => ({ id: `${repo}-edge`, source: 'tool', target: repo, evidence: [{ url: pinned(repo, 'README.md', 1), summary: quote('x'), verifiedOn: '2026-11-01' }] }));
  const data = { ...structuredClone(ecosystem), relationships: oneFileEach };
  const stale = { groups: [], cutoff: '2026-09-06' };
  const result = await checkPinnedEvidence(evidenceEntries(data), client, { concurrency: 1 });
  assert.equal(fileRequests, 2, 'no request is made after the limit is reached');
  assert.match(result.stopped, /GitHub rate limit reached after 2 request\(s\)\. It resets at 2026-12-05 \d\d:\d\d UTC\./);
  assert.deepEqual(result.counts, { confirmed: 1, unchecked: 3 });
  assert.deepEqual(result.items.map(item => item.status), ['confirmed', 'unchecked', 'unchecked', 'unchecked']);
  assert.equal(calls.length, 2, 'the limited answer is not retried');
  assert.ok(calls.every(call => call.init.headers.Authorization === 'Bearer secret'));
  const markdown = renderReport({
    today: '2026-12-05', since: '2026-11-28', entries: evidenceEntries(data), summary: coverageSummary(projects, data), stale, pinned: result,
    live: { total: 0, items: [], counts: {} }, candidates: { added: [], scanned: 0, fresh: [], queued: 0, unavailable: [], failures: [] },
    requests: { github: 2, pages: 0 }, seconds: 3, stopped: result.stopped,
  });
  assert.match(markdown, /\*\*The run stopped early: GitHub rate limit reached after 2 request\(s\)\. It resets at 2026-12-05 \d\d:\d\d UTC\.\*\* 3 pinned entries of the pinned sources were not checked\. The next weekly run, or a run started by hand, checks them again\./);
  assert.match(markdown, /## Requests\n\n2 GitHub API requests and 0 page requests in 3 s\./);
  // A run that was not stopped counts as action only through its findings.
  const run = { ...result, stale, pinned: result, live: { counts: {} }, candidates: { fresh: [] } };
  assert.equal(isActionable({ ...run, stopped: result.stopped }), true, 'a stopped run is something to act on');
  assert.equal(isActionable({ ...run, stopped: null, pinned: { counts: { confirmed: 4, unchecked: 0 } } }), false, 'an unchecked entry that a stopped run left behind is not itself a finding');
  assert.equal(isActionable({ ...run, stopped: null, live: { counts: { gone: 1 } } }), true);
});

test('evidence is stale by verification date, grouped by relationship', () => {
  const entries = evidenceEntries(ecosystem);
  const { cutoff, groups } = staleEvidence(entries, '2026-12-05');
  assert.equal(cutoff, '2026-09-06');
  assert.equal(MAX_AGE_DAYS, 90);
  assert.deepEqual(groups, [
    { relationship: 'tool-runner', evidence: [{ url: pinned('tool', 'docs/guide.md', 5), verifiedOn: '2026-08-15', kind: 'pinned' }] },
  ]);
  assert.equal(staleEvidence(entries, '2026-11-13').groups.length, 0, 'an entry verified exactly 90 days ago is not stale yet');
  assert.deepEqual(staleEvidence(entries, '2026-11-14').groups.map(group => group.relationship), ['tool-runner'], 'the day after, it is');
  assert.deepEqual(staleEvidence(entries, '2027-01-31').groups.map(group => group.relationship), ['runner-solo', 'tool-runner'], 'groups are relationships, not entries');
  assert.deepEqual(staleEvidence(entries, '2027-03-01').groups.map(group => group.relationship), ['runner-solo', 'tool-library', 'tool-runner']);
  assert.deepEqual(staleEvidence(entries, '2027-03-01').groups[2].evidence.map(item => item.verifiedOn), ['2026-10-01', '2026-08-15', '2026-10-01'], 'every stale entry of one relationship is listed, the live page included');
  assert.equal(isDay('2026-02-30'), false);
  assert.equal(isDay('2026-04-31'), false);
  assert.equal(isDay('2026-13-01'), false, 'an impossible month is refused, not thrown');
  assert.equal(isDay('2026-12-05'), true);
  assert.equal(isDay(undefined), false);
});

test('the report names every section and keeps a project without relationships as information', async () => {
  const github = scripted({ 'POST /graphql': graphqlFor({ fresh: 'Fresh\nNo link to another catalog repository.\n' }) });
  const result = await buildReport({
    data: ecosystem, projects, since: '2026-11-01', today: '2026-11-13', client: github.client,
    pageRequester: noNetworkPages(), queueText: `${CANDIDATE_QUEUE}\nsource\ttarget\treadme_source\n`,
    gitLog: history('data/projects/fresh.en.md\ndata/projects/fresh.zh.md\n'),
  });
  assert.match(result.markdown, /^# Ecosystem maintenance report\n\nReport date: 2026-11-13\. 5 catalog projects, 3 relationships, 5 evidence entries\. Projects added since 2026-11-01: 1 project\./);
  for (const heading of ['## 1. Evidence older than 90 days', '## 2. Pinned sources', '## 3. Live pages', '## 4. Projects without a curated relationship', '## 5. Candidate queue', '## Requests']) {
    assert.ok(result.markdown.includes(heading), heading);
  }
  assert.match(result.markdown, /3 of 3 entries confirmed: the quoted text stands on the cited line of 2 files\./);
  assert.match(result.markdown, /2 of 2 pages responded, 0 pages gone, 0 transient, 0 blocked\./);
  assert.match(result.markdown, /1 of 5 projects have no relationship\.[\s\S]*- apps \(1\): `fresh`/);
  assert.match(result.markdown, /Read the README of 1 project: 1 project without a relationship and 1 project added since 2026-11-01\. 0 references are not in the review queue yet/);
  assert.match(result.markdown, /None\. Every evidence entry was verified on or after 2026-08-15\./, 'an entry verified exactly 90 days ago is not stale');
  assert.match(result.markdown, /\| Pinned sources \| 0 entries to correct \| 3 confirmed, 0 transient or unchecked entries, 0 without a quote \|/);
  assert.doesNotMatch(result.markdown, /—/, 'no em dash in text published under the project name');
  assert.doesNotMatch(result.markdown.slice(result.markdown.indexOf('## 1.'), result.markdown.indexOf('## 2.')), /\| Relationship \|/, 'an empty list prints no table');
  assert.equal(isActionable(result), false, 'nothing here needs a maintainer');
  assert.equal(result.stopped, null);
  assert.deepEqual(result.requests, { github: 3, pages: 2 }, 'one GraphQL batch and two files');
  assert.deepEqual(result.candidates.added, ['fresh']);
  assert.equal(github.calls.filter(call => call.url.pathname === '/graphql').length, 1, '26 uncurated READMEs fit a few batches');
});

test('new README candidates are listed with the line they stand on, separately from the queue', async () => {
  let query = '';
  const { client } = scripted({ 'POST /graphql': async (url, init) => { query = JSON.parse(init.body).query; return graphqlFor({
    fresh: 'Fresh\nWorks with https://github.com/acme/tool and https://github.com/ACME/tool.git.\n',
    runner: 'Runner\nUses https://github.com/acme/library and https://github.com/acme/runner.\nRuns with https://github.com/acme/tool.\n',
  })(url, init); } });
  const gitLog = history('data/projects/runner.en.md\nREADME.md\ndata/projects/left.en.md\n', 'true');
  const queue = readCandidateQueue(`source\ttarget\treadme_source\nfresh\ttool\thttps://github.com/acme/fresh/blob/abc/README.md\n`);
  assert.deepEqual([...queue], ['fresh|tool']);
  assert.deepEqual(await addedSince('2026-11-01', { gitLog, listed: new Set(projects.map(project => project.slug)) }), ['runner'], 'a file that is no longer in the catalog is not an added project');
  const candidates = await candidateQueue({ projects, summary: coverageSummary(projects, ecosystem), since: '2026-11-01', client, queue, gitLog });
  assert.deepEqual(candidates.added, ['runner']);
  assert.deepEqual([...query.matchAll(/name:"([^"]+)"/g)].map(match => match[1]).sort(), ['fresh', 'runner'], 'only the uncurated and the newly added READMEs are read');
  assert.equal(candidates.scanned, 2);
  assert.equal(candidates.shallow, true, 'a shallow clone is reported, not hidden');
  // fresh to tool is queued; runner to tool is a published relationship; a self link and a repeated link are skipped.
  assert.equal(candidates.queued, 1, 'fresh to tool is already in the queue');
  assert.deepEqual(candidates.fresh, [
    { source: 'runner', target: 'library', sourceUrl: `https://github.com/acme/runner/blob/${COMMIT}/README.md`, snippet: 'Uses https://github.com/acme/library and https://github.com/acme/runner.' },
  ]);
  const withoutAdded = await candidateQueue({ projects, summary: coverageSummary(projects, ecosystem), since: '2026-11-01', client, queue, gitLog: history('') });
  assert.deepEqual(withoutAdded.fresh, [], 'the reference stands in the README of the project added since the previous report');
  assert.equal(withoutAdded.scanned, 1);
});

test('a week with nothing to read makes no README request at all', async () => {
  const { calls, client } = scripted({ 'POST /graphql': graphqlFor({}) });
  const complete = coverageSummary(projects.map(project => ({ ...project, slug: project.slug === 'fresh' ? 'linked' : project.slug })), {
    ...ecosystem, projects: { ...ecosystem.projects, linked: ['runtime'] }, relationships: [...ecosystem.relationships, { id: 'linked-tool', source: 'linked', target: 'tool', evidence: [] }],
  });
  const candidates = await candidateQueue({ projects: projects.map(project => ({ ...project, slug: project.slug === 'fresh' ? 'linked' : project.slug })), summary: complete, since: '2026-11-01', client, queue: new Set(), gitLog: history('') });
  assert.deepEqual(candidates.fresh, []);
  assert.equal(candidates.scanned, 0);
  assert.equal(calls.length, 0, 'no uncurated and no added project: the whole catalog is not read');
});

test('one tracked issue is created, updated or reopened, and never duplicated', async () => {
  const state = { labels: [], issues: [], calls: [] };
  // The real client over a scripted transport, so that statuses and headers are handled as in a run.
  const route = async (url, init = {}) => {
    const path = url.pathname.replace('/repos/acme/landscape', '');
    const method = init.method || 'GET';
    state.calls.push(`${method} ${path}${url.search}`);
    if (path === '/labels' && method === 'POST') { state.labels.push(JSON.parse(init.body).name); return json(201, {}); }
    if (path.startsWith('/labels/')) return state.labels.includes(decodeURIComponent(path.split('/').pop())) ? json(200, {}) : json(404, {});
    if (path === '/issues' && method === 'POST') {
      const { title, body, labels } = JSON.parse(init.body);
      const number = 100 + state.issues.length;
      state.issues.push({ number, title, body, labels, state: 'open', html_url: `https://github.com/acme/landscape/issues/${number}` });
      return json(201, state.issues.at(-1));
    }
    if (method === 'PATCH') { Object.assign(state.issues.find(issue => issue.number === Number(path.split('/').pop())), JSON.parse(init.body)); return json(200, {}); }
    assert.equal(url.searchParams.get('state'), 'all', 'a closed report is found too');
    assert.equal(url.searchParams.get('labels'), REPORT_LABEL);
    return json(200, state.issues.filter(issue => issue.labels.includes(url.searchParams.get('labels'))));
  };
  const client = createGitHubClient({ apiBase: API, token: 'secret', ...instant, transport: route });
  const args = { repository: 'acme/landscape', body: 'report v1', actionable: true };
  assert.deepEqual(await upsertReportIssue(client, { ...args, body: 'nothing to do', actionable: false }), { action: 'none', number: null, url: null });
  assert.deepEqual(state.calls, ['GET /issues?state=all&labels=ecosystem-report&per_page=100&page=1'], 'nothing is created, not even the label, and nothing is written');
  assert.deepEqual(await upsertReportIssue(client, args), { action: 'created', number: 100, url: 'https://github.com/acme/landscape/issues/100' });
  assert.deepEqual(state.labels, [REPORT_LABEL], 'the label is created once, with the first report that needs action');
  assert.equal(state.issues[0].title, REPORT_TITLE);
  assert.deepEqual(state.issues[0].labels, [REPORT_LABEL]);
  assert.equal((await upsertReportIssue(client, { ...args, body: 'report v2' })).action, 'updated');
  assert.equal(state.issues.length, 1, 'a second report does not open a second issue');
  assert.equal(state.issues[0].body, 'report v2');
  state.issues[0].state = 'closed';
  await upsertReportIssue(client, { ...args, body: 'report v3', actionable: false });
  assert.equal(state.issues[0].state, 'closed', 'nothing to act on leaves a closed issue closed');
  assert.equal(state.issues[0].body, 'report v3', 'but it still carries the latest report');
  assert.equal((await upsertReportIssue(client, { ...args, body: 'report v4' })).action, 'reopened');
  assert.equal(state.issues[0].state, 'open');
  // A similar title, or a pull request with the exact title, is not the tracked report.
  state.issues = [
    { number: 20, title: 'Ecosystem maintenance report question', body: '', state: 'open', labels: [REPORT_LABEL] },
    { number: 21, title: REPORT_TITLE, body: '', state: 'open', labels: [REPORT_LABEL], pull_request: {} },
  ];
  assert.equal((await upsertReportIssue(client, { ...args, body: 'v5' })).action, 'created', 'one report is opened when none matches');
  state.issues = [{ number: 22, title: ' ecosystem maintenance report ', body: 'old', state: 'open', labels: [REPORT_LABEL] }];
  assert.equal((await upsertReportIssue(client, { ...args, body: 'v6' })).action, 'updated');
  assert.equal(state.issues.length, 1, 'still one tracked report');
  assert.equal(state.issues[0].body, 'v6', 'the title is matched ignoring case and surrounding space');
  // The creation is not replayed: a second POST could open a second issue when the first succeeded
  // but its answer was lost. The next run finds the issue in its lookup instead.
  state.issues = [];
  state.labels = [REPORT_LABEL];
  let creations = 0;
  const flaky = createGitHubClient({ apiBase: API, token: 'secret', ...instant, transport: async (url, init = {}) => {
    if (init.method === 'POST' && url.pathname === '/repos/acme/landscape/issues') { creations++; return json(502, {}); }
    return route(url, init);
  } });
  await assert.rejects(upsertReportIssue(flaky, { ...args, body: 'not twice' }), /Could not open the tracked issue: HTTP 502/);
  assert.equal(creations, 1, 'one attempt only');
});

test('the issue body stays within what GitHub accepts', () => {
  const body = issueBody({ report: '# Ecosystem maintenance report\n\ncontent', today: '2026-12-05', runUrl: 'https://github.com/acme/landscape/actions/runs/1' });
  assert.match(body, /^Latest report: 2026-12-05\. From the \[workflow run\]\(https:\/\/github\.com\/acme\/landscape\/actions\/runs\/1\)\./);
  assert.match(body, /rewrites this body after each weekly run/);
  assert.equal(fitIssueBody(body), body);
  assert.ok(fitIssueBody('x'.repeat(70000), 60000).startsWith('x'.repeat(59500)), 'a body without a newline is cut at the limit just the same');
  assert.ok(fitIssueBody('x'.repeat(70000), 60000).length < 60000);
  const long = fitIssueBody(`${body}\n${'# heading\n'.repeat(20000)}last line`);
  assert.ok(long.length < 60200 && long.length > 59000);
  assert.match(long, /artifact of the workflow run\.$/);
});

test('a GraphQL rate limit leaves the rest of the report intact and is flagged', async () => {
  const github = scripted({ 'POST /graphql': json(200, { errors: [{ type: 'RATE_LIMITED', message: 'slow down' }] }) });
  const result = await buildReport({
    data: ecosystem, projects, since: '2026-11-28', today: '2026-12-05', client: github.client,
    pageRequester: noNetworkPages(), queueText: '', gitLog: history(''),
  });
  assert.match(result.stopped, /GitHub GraphQL rate limit reached after \d+ request\(s\)/);
  assert.equal(result.pinned.stopped, null, 'the pinned sources were checked in full');
  assert.deepEqual(result.pinned.counts, { confirmed: 3 });
  assert.deepEqual(result.live.counts, { ok: 2 });
  assert.deepEqual(result.candidates.fresh, []);
  assert.deepEqual(result.candidates.failures, [], 'a rate limit is not a failed batch');
  assert.equal(result.candidates.stopped, result.stopped, 'the scan remembers why it stopped');
  assert.equal(result.candidates.unavailable.length, 0, 'READMEs that were never requested are not missing');
  assert.match(result.markdown, /the README scan was not completed/);
  assert.match(result.markdown, /- The README scan stopped early: GitHub GraphQL rate limit reached after \d+ request\(s\)/);
  assert.equal(result.candidates.scanned, 0);
  assert.equal(isActionable(result), true);
});

test('an ordinary failure of a README batch is reported as unavailable, not as a rate limit', async () => {
  const github = scripted({ 'POST /graphql': () => json(502, { message: 'Bad gateway' }) });
  const result = await buildReport({
    data: ecosystem, projects, since: '2026-11-28', today: '2026-12-05', client: github.client,
    pageRequester: noNetworkPages(), queueText: '', gitLog: history(''),
  });
  assert.equal(result.stopped, null, 'a bad gateway is not a rate limit');
  assert.deepEqual(result.candidates.failures, ['README batch unavailable: GraphQL query failed: HTTP 502']);
  assert.equal(result.candidates.stopped, null);
  assert.equal(result.candidates.unavailable[0].reason, 'missing or unavailable');
  assert.equal(result.candidates.unavailable[0].slug, 'fresh');
  assert.match(result.markdown, /\| fresh \| https:\/\/github\.com\/Acme\/Fresh \| missing or unavailable \|/);
});
