// Weekly ecosystem maintenance report.
//
// Usage:
//   node scripts/ecosystem-maintenance.mjs [--since YYYY-MM-DD] [--today YYYY-MM-DD]
//                                          [--out report.md] [--details report.json] [--publish]
//
// Needs GITHUB_TOKEN, or a signed-in GitHub CLI. The report is read-only: it lists what a
// maintainer may want to look at and changes nothing. A relationship, an evidence entry or a
// verification date changes only in a reviewed pull request.
//
// Sections: evidence older than 90 days, pinned sources re-checked, live pages requested,
// projects without a curated relationship, new README candidates.
import { execFile } from 'node:child_process';
import fs, { appendFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { SITE } from '../src/lib/landscape.mjs';
import { catalogRepos, coverageSummary, loadEcosystem, scanReadmes, scanSummary } from './ecosystem-coverage.mjs';
import { createGitHubClient, createRequester, mapPool, RateLimitStopped, resolveToken } from './github-client.mjs';
import { loadProjectDocuments } from './lib.mjs';

export const REPORT_TITLE = 'Ecosystem maintenance report';
export const REPORT_LABEL = 'ecosystem-report';
export const CANDIDATE_QUEUE = 'docs/reviews/ecosystem-readme-candidates.tsv';
export const MAX_AGE_DAYS = 90;
// A file of an official repository, at a commit, with the cited line: .../blob/<commit>/<path>#L<n>
const PINNED_SOURCE = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([0-9a-f]{40})\/([^#]+)#L(\d+)$/;
const DAY_MS = 86400000;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

const cell = (text, length = 200) => (text.length > length ? `${text.slice(0, length - 1)}…` : text).replace(/\|/g, '\\|');
const table = (columns, rows, limit) => rows.length ? tableRows(columns, rows, limit) : [];
const tableRows = (columns, rows, limit) => {
  const lines = [`| ${columns.join(' | ')} |`, `| ${columns.map(() => '---').join(' | ')} |`, ...rows.slice(0, limit).map(row => `| ${row.map(value => cell(String(value))).join(' | ')} |`)];
  if (rows.length > limit) lines.push(`| ${Array(columns.length - 1).fill('').join(' | ')} | and ${rows.length - limit} more, listed in the report artifact |`);
  return lines;
};
const countBy = (items, key) => items.reduce((counts, item) => { counts[key(item)] = (counts[key(item)] || 0) + 1; return counts; }, {});
const list = (count, singular, plural = `${singular}s`) => `${count} ${count === 1 ? singular : plural}`;

export const shiftDate = (day, days) => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
export const isDay = value => {
  if (!DAY.test(value || '')) return false;
  try { return shiftDate(value, 0) === value; } catch { return false; }
};

export function parseEvidenceUrl(url) {
  const match = typeof url === 'string' ? url.match(PINNED_SOURCE) : null;
  if (!match) return { kind: 'live' };
  return {
    kind: 'pinned', owner: match[1], repo: match[2], commit: match[3], line: Number(match[5]),
    path: (() => { try { return decodeURIComponent(match[4]); } catch { return match[4]; } })(),
  };
}

// The quote stands between typographic quotes in the English summary (the Chinese one as a fallback).
export const quotedText = summary => [summary?.en, summary?.zh]
  .map(text => text?.match(/“([^]+)”/)?.[1]).find(text => text && text.trim()) || null;

const normalize = text => text.replace(/\s+/g, ' ').trim();
export const quoteOnLine = (line, quote) => {
  const haystack = normalize(line);
  // An elided quote ("…" or "...") is present when every part of it is, in the order of the quote.
  let after = 0;
  for (const part of quote.split(/…|\.\.\./).map(normalize).filter(Boolean)) {
    const at = haystack.indexOf(part, after);
    if (at === -1) return false;
    after = at + part.length;
  }
  return true;
};

// One row per evidence entry, with its parsed source and its quote.
export function evidenceEntries(data) {
  return data.relationships.flatMap(edge => edge.evidence.map((evidence, index) => ({
    relationship: edge.id, source: edge.source, target: edge.target, index,
    url: evidence.url, verifiedOn: evidence.verifiedOn, quote: quotedText(evidence.summary), ...parseEvidenceUrl(evidence.url),
  })));
}

export function staleEvidence(entries, today, maxAgeDays = MAX_AGE_DAYS) {
  const cutoff = shiftDate(today, -maxAgeDays);
  const groups = new Map();
  for (const entry of entries.filter(item => item.verifiedOn < cutoff)) {
    const group = groups.get(entry.relationship) || groups.set(entry.relationship, { relationship: entry.relationship, evidence: [] }).get(entry.relationship);
    group.evidence.push({ url: entry.url, verifiedOn: entry.verifiedOn, kind: entry.kind });
  }
  return { cutoff, groups: [...groups.values()].sort((a, b) => a.relationship.localeCompare(b.relationship)) };
}

// A status is never read as proof: only 404 and 410 say that a page or a file is gone.
export function classifyPage(status) {
  if (status >= 200 && status < 400) return 'ok';
  if (status === 404 || status === 410) return 'gone';
  if (status === 0 || status === 403 || status === 429 || status >= 500) return 'transient';
  return 'blocked';
}

export function classifyFile(status) {
  if (status === 200) return 'ok';
  if (status === 404 || status === 410) return 'unavailable';
  return classifyPage(status);
}

const failureDetail = failure => failure.error
  ? ['TimeoutError', 'AbortError'].includes(failure.error.name) ? 'timeout' : failure.error.cause?.code || failure.error.code || failure.error.message
  : `HTTP ${failure.status}`;

// Reads one file of an official repository at the cited commit through the contents API.
export async function fetchPinnedFile(client, { owner, repo, commit, path }) {
  const response = await client.request(`/repos/${owner}/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`, { query: { ref: commit } });
  if (response.status !== 200) return { status: response.status, error: response.error };
  const file = response.json();
  if (file.encoding === 'base64' && typeof file.content === 'string') return { status: 200, text: Buffer.from(file.content, 'base64').toString('utf8') };
  // Above the contents size limit the API names the blob instead.
  if (typeof file.git_url === 'string') {
    const blob = await client.request(file.git_url, { accept: 'application/vnd.github.raw' });
    return blob.ok ? { status: 200, text: blob.body } : { status: blob.status, error: blob.error };
  }
  return { status: 200, text: null };
}

function assessQuote(file, entry) {
  if (file.status !== 200) return { status: classifyFile(file.status), detail: failureDetail(file) };
  if (file.text === null) return { status: 'unavailable', detail: 'not a text file' };
  if (!entry.quote) return { status: 'unquoted', detail: 'the summary paraphrases the source instead of quoting it' };
  const lines = file.text.split('\n').map(line => line.replace(/\r$/, ''));
  if (entry.line >= 1 && quoteOnLine(lines[entry.line - 1] || '', entry.quote)) return { status: 'confirmed', detail: '' };
  const found = lines.findIndex(line => quoteOnLine(line, entry.quote));
  return found === -1
    ? { status: 'missing', detail: `not in the file; line ${entry.line} reads: ${cell(lines[entry.line - 1] ?? '') || '(empty line)'}` }
    : { status: 'moved', detail: `the quote now stands on line ${found + 1}` };
}

// Re-checks every pinned entry. A file is fetched once, however many entries share it. On a
// rate limit the run stops making requests and the remaining entries are reported as unchecked.
export async function checkPinnedEvidence(entries, client, { concurrency = 8, fetchFile = fetchPinnedFile } = {}) {
  const pinned = entries.filter(item => item.kind === 'pinned');
  const files = new Map();
  for (const entry of pinned) {
    const key = `${entry.owner}/${entry.repo}/${entry.commit}/${entry.path}`;
    const file = files.get(key) || files.set(key, { key, owner: entry.owner, repo: entry.repo, commit: entry.commit, path: entry.path, entries: [] }).get(key);
    file.entries.push(entry);
  }
  const queue = [...files.values()];
  const results = new Map();
  let cursor = 0;
  let stopped = null;
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
    // Requests already in flight when the limit is reached finish; none is started after it.
    while (stopped === null && cursor < queue.length) {
      const file = queue[cursor++];
      try {
        const fetched = await fetchFile(client, file);
        for (const entry of file.entries) results.set(entry, assessQuote(fetched, entry));
      } catch (error) {
        if (!(error instanceof RateLimitStopped)) throw error;
        stopped = error.message;
        cursor = queue.length;
      }
    }
  }));
  const items = pinned.map(entry => {
    const { quote, ...row } = entry;
    return results.has(entry) ? { ...row, ...results.get(entry) } : { ...row, status: 'unchecked', detail: stopped || '' };
  });
  return { total: items.length, files: queue.length, stopped, items, counts: countBy(items, item => item.status) };
}

// Requests each live documentation page with bounded retries. The GitHub token is never sent to it.
export async function checkLivePages(urls, { concurrency = 4, get } = {}) {
  const items = await mapPool([...new Set(urls)], concurrency, async url => {
    let response;
    try {
      response = await get(url);
    } catch (error) {
      response = { status: 0, error };
    }
    const status = classifyPage(response.status);
    return { url, status, detail: status === 'ok' ? '' : failureDetail(response) };
  });
  return { total: items.length, items, counts: countBy(items, item => item.status) };
}

// The review queue is a TSV of source, target and README link. Its header line is not a pair.
export const readCandidateQueue = text => new Set(text.split('\n').filter(line => line.trim() && !/^source\t/.test(line))
  .map(line => line.split('\t').slice(0, 2).join('|')));

// git is called with an argument array and without a shell; the only variable part is a validated date.
const runGit = args => new Promise((done, failed) => execFile('git', args, { maxBuffer: 16 * 1024 * 1024 }, (error, stdout) => error ? failed(error) : done(stdout)));

// Projects whose catalog files were first added since a date. Needs the repository history.
export async function addedSince(since, { gitLog = runGit, listed } = {}) {
  const output = await gitLog(['log', '--diff-filter=A', '--name-only', '--format=', `--since=${since}`, '--', 'data/projects']);
  const slugs = new Set();
  for (const file of output.split('\n').map(line => line.trim()).filter(Boolean)) {
    const match = file.match(/^data\/projects\/(.+)\.(en|zh)\.md$/);
    if (match && (!listed || listed.has(match[1]))) slugs.add(match[1]);
  }
  return [...slugs].sort();
}

// Reads the READMEs of the projects without a relationship and of those added since the
// previous report, and separates references that are not in the review queue yet.
export async function candidateQueue({ projects, summary, since, client, queue, gitLog = runGit }) {
  const added = await addedSince(since, { gitLog, listed: new Set(projects.map(project => project.slug)) });
  // A shallow clone has little history; the report says so instead of listing quietly too little.
  const shallow = (await gitLog(['rev-parse', '--is-shallow-repository'])).trim() === 'true';
  // Nothing to read means no request at all: an empty selection would read the whole catalog.
  const only = new Set([...summary.uncuratedSlugs, ...added]);
  let scan;
  try {
    scan = only.size ? await scanReadmes(catalogRepos(projects), { client, only }) : { results: {}, failures: [] };
  } catch (error) {
    if (!(error instanceof RateLimitStopped) || !error.results) throw error;
    // READMEs read before the limit are reported; the others stay unscanned, not missing.
    scan = { results: error.results, failures: error.failures, stopped: error.message };
  }
  const report = scanSummary(scan.results, projects, catalogRepos(projects), summary.verifiedPairs);
  const fresh = report.candidates.filter(candidate => !queue.has(`${candidate.source}|${candidate.target}`));
  return {
    since, added, scanned: report.scanned.length, statuses: report.readmeStatuses, unavailable: report.unavailableSources,
    failures: scan.failures, fresh, queued: report.candidates.length - fresh.length, shallow, stopped: scan.stopped || null,
  };
}

export function renderReport({ today, since, entries, stale, pinned, live, summary, candidates, requests, seconds, stopped }) {
  const oldest = entries.map(entry => entry.verifiedOn).sort()[0];
  const toCorrect = ['moved', 'missing', 'unavailable'].reduce((sum, status) => sum + (pinned.counts[status] || 0), 0);
  const lines = [
    `# ${REPORT_TITLE}`, '',
    `Report date: ${today}. ${list(summary.projects, 'catalog project')}, ${list(summary.relationships, 'relationship')}, ${list(entries.length, 'evidence entry', 'evidence entries')}. Projects added since ${since}: ${list(candidates.added.length, 'project')}.`, '',
    'This report is read-only. It changes no relationship, evidence entry or verification date: each change is made in a reviewed pull request. A timeout, 403 or 429 is a retry item for the next run, not proof that a source or a relationship is dead.', '',
    '| Area | Needs attention | Information |', '| --- | --- | --- |',
    `| Evidence older than ${MAX_AGE_DAYS} days | ${list(stale.groups.length, 'relationship')} | oldest verification date ${oldest} |`,
    `| Pinned sources | ${list(toCorrect, 'entry', 'entries')} to correct | ${pinned.counts.confirmed || 0} confirmed, ${list((pinned.counts.transient || 0) + (pinned.counts.unchecked || 0), 'transient or unchecked entry', 'transient or unchecked entries')}, ${pinned.counts.unquoted || 0} without a quote |`,
    `| Live pages | ${list(live.counts.gone || 0, 'page')} gone | ${live.counts.ok || 0} responded, ${list(live.counts.transient || 0, 'transient page')}, ${live.counts.blocked || 0} blocked |`,
    `| Projects without a relationship | none | ${list(summary.uncurated, 'project')}. A project without relationships is uncurated, not defective |`,
    `| README candidates | ${list(candidates.fresh.length, 'new reference')} | ${list(candidates.queued, 'reference')} already in the review queue |`,
    '',
  ];
  if (stopped) lines.push(`**The run stopped early: ${stopped}** ${[pinned.stopped ? `${list(pinned.counts.unchecked || 0, 'pinned entry', 'pinned entries')} of the pinned sources were not checked` : '', candidates.stopped ? 'the README scan was not completed' : ''].filter(Boolean).join(' and ')}. The next weekly run, or a run started by hand, checks them again.`, '');

  lines.push(`## 1. Evidence older than ${MAX_AGE_DAYS} days`, '',
    stale.groups.length
      ? `Read each source again before updating \`verifiedOn\`, and update both translations together. Cutoff: verified before ${stale.cutoff}.`
      : `None. Every evidence entry was verified on or after ${stale.cutoff}.`, '');
  lines.push(...table(['Relationship', 'Evidence', 'Verified on'], stale.groups.flatMap(group => group.evidence.map(item => [group.relationship, item.url, item.verifiedOn])), 300), '');

  const flagged = pinned.items.filter(item => item.status !== 'confirmed');
  lines.push('## 2. Pinned sources', '',
    `${pinned.counts.confirmed || 0} of ${pinned.total} entries confirmed: the quoted text stands on the cited line of ${pinned.files} files. ` +
    `${pinned.counts.moved || 0} moved to another line, ${pinned.counts.missing || 0} no longer found, ${pinned.counts.unavailable || 0} file or commit unavailable, ` +
    `${pinned.counts.unquoted || 0} without a quote to check, ${pinned.counts.transient || 0} transient, ${pinned.counts.blocked || 0} blocked, ${pinned.counts.unchecked || 0} unchecked.`, '',
    'A moved or missing quote means that the entry does not match its own pinned source: correct the quote, the line or the URL. An unavailable file or commit means that the source was removed or the repository is no longer public: replace it with an official source that supports the same claim, or withdraw the edge when none does. A transient entry is checked again next week.', '');
  for (const transient of [false, true]) {
    const rows = flagged.filter(item => ['transient', 'unchecked'].includes(item.status) === transient);
    if (rows.length) lines.push(...table(['Relationship', 'Source', 'Line', 'Result', 'Detail'], rows.map(item => [item.relationship, item.url, item.line, item.status, item.detail]), transient ? 100 : 200), '');
  }

  lines.push('## 3. Live pages', '',
    `${live.counts.ok || 0} of ${live.total} pages responded, ${list(live.counts.gone || 0, 'page')} gone, ${live.counts.transient || 0} transient, ${live.counts.blocked || 0} blocked.`, '',
    'A gone page is checked by hand first: look for an official relocated or versioned page that states the same claim before changing an edge.', '');
  lines.push(...table(['Page', 'Result', 'Detail'], live.items.filter(item => item.status !== 'ok').map(item => [item.url, item.status, item.detail]), 100), '');

  lines.push('## 4. Projects without a curated relationship', '',
    `${summary.uncurated} of ${summary.projects} projects have no relationship. The empty state means "not yet curated", not "no ecosystem".`, '',
    ...Object.entries(summary.uncuratedByCategory).map(([category, slugs]) => `- ${category} (${slugs.length}): ${slugs.map(slug => `\`${slug}\``).join(', ')}`), '');

  lines.push('## 5. Candidate queue', '',
    `Read the README of ${list(candidates.scanned, 'project')}: ${list(summary.uncurated, 'project')} without a relationship and ${list(candidates.added.length, 'project')} added since ${candidates.since}. ` +
    `${candidates.fresh.length} references are not in the review queue yet, ${candidates.queued} already are. A README link can be a dependency, a comparison, a credit or a mention: read the context and an official integration guide before adding a relationship. Candidates never reach the site from here.`, '',
    `Queue file: \`${CANDIDATE_QUEUE}\` in the repository.${candidates.shallow ? ' The repository history is shallow here, so the list of projects added since the previous report may be incomplete.' : ''}`, '');
  lines.push(...table(['Source', 'Target', 'README line', 'README'], candidates.fresh.map(item => [item.source, item.target, item.snippet, item.sourceUrl]), 200), '');
  lines.push(...table(['Project', 'Repository', 'README'], candidates.unavailable.map(item => [item.slug, item.repo, item.reason]), 100), '');
  if (candidates.stopped) lines.push(`- The README scan stopped early: ${candidates.stopped}`);
  if (candidates.failures.length) lines.push('Batches that could not be read (transient, read again next run):', ...candidates.failures.map(failure => `- ${failure}`), '');

  lines.push('## Requests', '', `${requests.github} GitHub API requests and ${requests.pages} page requests in ${seconds} s.`);
  return lines.join('\n');
}

// An issue body is limited to 65,536 characters; the complete report is in the workflow artifact.
export const fitIssueBody = (body, limit = 60000) => body.length <= limit
  ? body
  // Cut at a line end when there is one near the limit; a body without one is cut at the limit.
  : `${body.slice(0, (cut => cut > 0 ? cut : limit - 200)(body.lastIndexOf('\n', limit - 200)))}\n\nThe rest of this report is in the \`ecosystem-maintenance-report\` artifact of the workflow run.`;

export function issueBody({ report, today, runUrl }) {
  return [
    `Latest report: ${today}.${runUrl ? ` From the [workflow run](${runUrl}).` : ''}`,
    '',
    'The `ecosystem-maintenance` workflow rewrites this body after each weekly run, and after a run started by hand. One issue is kept, so earlier reports stay in its edit history.',
    `The report only lists what may need a maintainer. It changes no relationship, evidence entry or verification date: make each change in a pull request, following the [maintenance guide](${SITE.repo}/blob/main/docs/ecosystem-maintenance.md).`,
    '',
    report,
  ].join('\n');
}

// One tracked issue, looked up by label and exact title; its body is replaced, so a run never
// opens a second one. Nothing is created while there is nothing to act on.
export async function upsertReportIssue(client, { repository, body, title = REPORT_TITLE, label = REPORT_LABEL, actionable }) {
  const base = `/repos/${repository}`;
  let found = null;
  for (let page = 1; page <= 5 && !found; page += 1) {
    const response = await client.request(`${base}/issues`, { keepReserve: false, query: { state: 'all', labels: label, per_page: 100, page } });
    // A label that does not exist yet has no issues: GitHub answers an empty list, or 404 or 422.
    if (!response.ok && ![404, 422].includes(response.status)) throw new Error(`Could not look up the tracked issue: HTTP ${response.status}`);
    const issues = response.ok ? response.json() : [];
    found = issues.find(issue => !issue.pull_request && issue.title.trim().toLowerCase() === title.toLowerCase()) || null;
    if (issues.length < 100) break;
  }
  if (found) {
    const updated = await client.request(`${base}/issues/${found.number}`, { method: 'PATCH', keepReserve: false, body: { body, ...(actionable ? { state: 'open' } : {}) } });
    if (!updated.ok) throw new Error(`Could not update issue #${found.number}: HTTP ${updated.status}`);
    return { action: actionable && found.state !== 'open' ? 'reopened' : 'updated', number: found.number, url: found.html_url };
  }
  if (!actionable) return { action: 'none', number: null, url: null };
  // The label is created only when the first report has something to act on.
  if ((await client.request(`${base}/labels/${encodeURIComponent(label)}`, { keepReserve: false })).status === 404) {
    const created = await client.request(`${base}/labels`, { method: 'POST', keepReserve: false, body: { name: label, color: 'c5def5', description: 'Weekly ecosystem maintenance report' } });
    if (![201, 422].includes(created.status)) throw new Error(`Could not create the ${label} label: HTTP ${created.status}`);
  }
  // Not retried: a second POST could open a second issue when the first one succeeded but its answer was lost.
  const response = await client.request(`${base}/issues`, { method: 'POST', keepReserve: false, retry: false, body: { title, body, labels: [label] } });
  if (!response.ok) throw new Error(`Could not open the tracked issue: HTTP ${response.status}`);
  const issue = response.json();
  return { action: 'created', number: issue.number, url: issue.html_url };
}

export const isActionable = report => Boolean(report.stale.groups.length) ||
  ['moved', 'missing', 'unavailable'].some(status => report.pinned.counts[status]) || Boolean(report.live.counts.gone) ||
  Boolean(report.candidates.fresh.length) || Boolean(report.stopped);

export async function buildReport({ data, projects, since, today, client, pageRequester, queueText, gitLog = runGit, concurrency = 8, now = Date.now }) {
  const started = now();
  const entries = evidenceEntries(data);
  const summary = coverageSummary(projects, data);
  const readCandidates = async () => {
    try {
      return await candidateQueue({ projects, summary, since, client, queue: readCandidateQueue(queueText), gitLog });
    } catch (error) {
      if (!(error instanceof RateLimitStopped)) throw error;
      // The README scan has its own GraphQL budget; the rest of the report is still produced.
      return { since, added: [], scanned: 0, fresh: [], queued: 0, unavailable: [], failures: [`The README scan stopped early: ${error.message}`], shallow: false, stopped: error.message };
    }
  };
  const [candidates, pinned, live] = await Promise.all([
    readCandidates(),
    checkPinnedEvidence(entries, client, { concurrency }),
    // The pinned sources use the GitHub budget; live pages use none of it.
    checkLivePages(entries.filter(entry => entry.kind === 'live').map(entry => entry.url), {
      concurrency: 4,
      get: async url => {
        try {
          return await pageRequester.request(url, { headers: { 'User-Agent': 'ai-native-landscape', Accept: 'text/html,application/xhtml+xml' }, redirect: 'follow' });
        } catch (error) {
          return { status: 0, error };
        }
      },
    }),
  ]);
  const report = {
    today, since, entries, summary, stale: staleEvidence(entries, today), pinned, live, candidates,
    requests: { github: client.requests, pages: pageRequester.requests },
    seconds: Math.round((now() - started) / 1000),
    stopped: pinned.stopped || candidates.stopped || null,
  };
  return { ...report, markdown: renderReport(report) };
}

async function main() {
  const { values } = parseArgs({ options: {
    since: { type: 'string' }, today: { type: 'string' }, out: { type: 'string' }, details: { type: 'string' }, publish: { type: 'boolean' }, concurrency: { type: 'string' },
  } });
  for (const [name, value] of Object.entries({ since: values.since, today: values.today })) {
    if (value !== undefined && !isDay(value)) throw new Error(`--${name}: ${value} is not a YYYY-MM-DD date`);
  }
  const today = values.today || new Date().toISOString().slice(0, 10);
  const since = values.since || shiftDate(today, -7);
  const token = resolveToken();
  const client = createGitHubClient({ token });
  const result = await buildReport({
    data: await loadEcosystem(), projects: loadProjectDocuments(), since, today, client, pageRequester: createRequester(),
    queueText: fs.readFileSync(new URL(`../${CANDIDATE_QUEUE}`, import.meta.url), 'utf8'), concurrency: Number(values.concurrency) || 8,
  });
  if (values.out) writeFileSync(resolve(values.out), `${result.markdown}\n`);
  if (values.details) writeFileSync(resolve(values.details), `${JSON.stringify({
    today: result.today, since: result.since, seconds: result.seconds, requests: result.requests, stopped: result.stopped,
    stale: result.stale, pinned: result.pinned, live: result.live, candidates: result.candidates,
  }, null, 2)}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${result.markdown}\n`);
  console.log(result.markdown.split('\n').filter(line => line.startsWith('| ') || line.startsWith('**')).join('\n'));

  if (values.publish) {
    const repository = process.env.GITHUB_REPOSITORY || SITE.repo.replace('https://github.com/', '');
    const body = fitIssueBody(issueBody({ report: result.markdown, today, runUrl: process.env.RUN_URL || '' }));
    const issue = await upsertReportIssue(client, { repository, body, actionable: isActionable(result) });
    console.log(`Tracked issue: ${issue.action}${issue.number ? ` #${issue.number} ${issue.url}` : ''}`);
    if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `issue=${issue.url || ''}\nactionable=${isActionable(result)}\nstopped=${Boolean(result.stopped)}\n`);
  }
  // A run that stopped on the rate limit has written its partial report, and fails so that the gap is seen.
  if (result.stopped) {
    console.error(`Stopped early: ${result.stopped}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
