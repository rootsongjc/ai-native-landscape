import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const RUN = 'https://github.com/test/landscape/actions/runs/42';
const PULL = 'https://github.com/test/landscape/pull/7';
const date = /^\d{4}-\d{2}-\d{2}$/;

// A throwaway copy of the repository: the script, a few projects, a fake GitHub API and,
// on request, data/avatars.json and existing Tomb records. With `history` the files sit
// in two commits, so that a Tomb record can cite the first one as the listing. `clock`
// freezes the time of the run.
function fixture(t, { projects, responses, avatars, records, history = false, clock = '' }) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'landscape-health-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  for (const dir of ['scripts', 'data/projects', 'data/lifecycle']) fs.mkdirSync(path.join(root, dir), { recursive: true });
  const write = (name, content) => fs.writeFileSync(path.join(root, name), content);
  fs.copyFileSync(new URL('./health-check.mjs', import.meta.url), path.join(root, 'scripts/health-check.mjs'));
  for (const [slug, { name = slug, repo = `https://github.com/test/${slug}` }] of Object.entries(projects)) {
    for (const lang of ['en', 'zh']) write(`data/projects/${slug}.${lang}.md`, `---\nname: ${name}\nrepo: ${repo}\ncategory: agents\n---\n`);
  }
  if (avatars) write('data/avatars.json', JSON.stringify(avatars));
  if (records) write('data/lifecycle/records.json', JSON.stringify(records));
  write('mock.mjs', `const responses = ${JSON.stringify(responses)};\nglobalThis.fetch = async url => { const body = responses[url]; return body === 404 ? { status: 404, ok: false } : body ? { status: 200, ok: true, json: async () => body } : { status: 500, ok: false }; };`
    + (clock ? `\nconst now = ${JSON.stringify(clock)};\nglobalThis.Date = class extends Date { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return new Date(now).getTime(); } };` : ''));
  const git = (args, dates = {}) => spawnSync('git', ['-C', root, '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...args], {
    encoding: 'utf8',
    // The commits carry fixed dates and neither the developer's hooks nor signing.
    env: { ...process.env, GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com', ...dates },
  });
  if (history) {
    const at = (day) => ({ GIT_AUTHOR_DATE: day, GIT_COMMITTER_DATE: day });
    git(['init', '-q']);
    git(['remote', 'add', 'origin', 'https://github.com/test/landscape']);
    git(['add', '-A']);
    // 03:04 in UTC+8 is still the previous day in UTC, so the listing date shows
    // whether the author's time zone or UTC is used.
    git(['commit', '-q', '-m', 'first'], at('2026-01-02 03:04:05 +0800'));
    fs.appendFileSync(path.join(root, 'data/projects/archived.en.md'), 'A later edit.\n');
    git(['add', '-A']);
    git(['commit', '-q', '-m', 'second'], at('2026-03-04 05:06:07 +0000'));
  }
  const run = (args = [], env = {}) => spawnSync(process.execPath, ['--import', path.join(root, 'mock.mjs'), path.join(root, 'scripts/health-check.mjs'), ...args], {
    cwd: root, encoding: 'utf8', env: { ...process.env, GITHUB_TOKEN: 'test', HEALTH_CHECK_REPORT: '', HEALTH_CHECK_RUN_URL: '', ...env },
  });
  return {
    root,
    run,
    exists: (name) => fs.existsSync(path.join(root, name)),
    json: (name) => JSON.parse(fs.readFileSync(path.join(root, name), 'utf8')),
    first: history ? git(['rev-parse', 'HEAD~1']).stdout.trim() : '',
  };
}

const repo = (ownerRepo, body) => [`https://api.github.com/repos/${ownerRepo}`, body === 404 ? 404 : { archived: false, full_name: ownerRepo, ...body }];

for (const dryRun of [false, true]) test(`health-check ${dryRun ? 'dry run preserves' : 'removal prunes'} ecosystem and governance references`, (t) => {
  const ecosystem = {
    version: 1, capabilities: {}, projects: { archived: [], missing: [], kept: [], other: [] },
    relationships: [
      { source: 'archived', target: 'kept' },
      { source: 'kept', target: 'missing' },
      { source: 'kept', target: 'other' },
    ],
  };
  const f = fixture(t, {
    projects: Object.fromEntries(['archived', 'missing', 'kept', 'other'].map(slug => [slug, {}])),
    responses: Object.fromEntries([repo('test/archived', { archived: true }), repo('test/missing', 404), repo('test/kept'), repo('test/other')]),
  });
  fs.writeFileSync(path.join(f.root, 'data/ecosystem.json'), JSON.stringify(ecosystem));
  const governance = { organizations: { foundation: {} }, projects: { archived: {}, missing: {}, kept: {} } };
  fs.writeFileSync(path.join(f.root, 'data/governance.json'), JSON.stringify(governance));
  const result = f.run(dryRun ? ['--dry-run'] : []);
  assert.equal(result.status, 1, result.stderr);
  assert.deepEqual(f.json('data/governance.json'), dryRun ? governance : { ...governance, projects: { kept: {} } });
  if (dryRun) assert.deepEqual(f.json('data/ecosystem.json'), ecosystem);
  else {
    assert.deepEqual(Object.keys(f.json('data/ecosystem.json').projects), ['kept', 'other']);
    assert.deepEqual(f.json('data/ecosystem.json').relationships, [{ source: 'kept', target: 'other' }]);
  }
  for (const lang of ['en', 'zh']) for (const slug of ['archived', 'missing']) assert.equal(f.exists(`data/projects/${slug}.${lang}.md`), dryRun);
  assert.ok(f.exists('data/projects/kept.en.md'));
  // Without a Git history or an owner to read, nothing is guessed for the listing or the avatar.
  const tomb = dryRun ? [] : f.json('data/lifecycle/records.json');
  assert.deepEqual(tomb.map(record => [record.slug, record.outcome, record.checked.state, record.listedDate, record.listedSource, record.removalSource, record.ownerAvatarId]), dryRun ? [] : [
    ['archived', 'archived', 'archived', null, null, null, undefined],
    ['missing', 'gone', '404', null, null, null, undefined],
  ]);
});

test('health-check gives each removed project a Tomb record from the API, the avatars and its first commit', (t) => {
  const source = 'https://github.com/test/landscape/pull/5';
  const old = {
    slug: 'old', ownerAvatarId: 999, catalogSlug: 'old', name: 'Old', repo: 'https://github.com/org-o/old', category: 'agents',
    listedDate: '2025-01-01', listedSource: 'https://github.com/test/landscape/commit/1111111111111111111111111111111111111111',
    outcome: 'archived', removedDate: '2025-06-01', removalSource: 'https://github.com/test/landscape/pull/1',
    checked: { state: 'archived', fullName: 'org-o/old', redirected: false }, checkedDate: '2025-06-01',
  };
  const { proposalReason, ...proposed } = {
    slug: 'proposed', ownerAvatarId: 1004, catalogSlug: 'proposed', name: 'Proposed', repo: 'https://github.com/org-k/proposed', category: 'agents',
    listedDate: '2026-01-01', listedSource: source, outcome: 'proposed', proposalReason: 'archived',
    removedDate: null, removalSource: source, checked: { state: 'archived' }, checkedDate: '2026-01-01',
    firstFlag: { date: '2025-12-01', source: 'https://github.com/test/landscape/commit/2222222222222222222222222222222222222222' },
    note: { en: 'Reason from source.', zh: '来自来源的原因。' }, noteSource: source,
  };
  const f = fixture(t, {
    history: true,
    projects: {
      archived: { name: 'Archived one', repo: 'https://github.com/org-a/archived' },
      kept: { repo: 'https://github.com/org-a/kept' },
      missing: { repo: 'https://github.com/org-m/missing' },
      vanished: { repo: 'https://github.com/org-u/vanished' },
      proposed: { name: 'Proposed', repo: 'https://github.com/org-k/proposed' },
    },
    avatars: { 'org-a': 1001, 'org-m': 1002, 'org-k': 1004 },
    records: [old, proposed],
    responses: Object.fromEntries([
      repo('org-a/archived', { archived: true, full_name: 'Org-A/Archived', owner: { id: 1001 } }),
      repo('org-a/kept'), repo('org-m/missing', 404), repo('org-u/vanished', 404),
      repo('org-k/proposed', { archived: true }),
      ['https://api.github.com/users/org-u', { id: 1003 }], ['https://api.github.com/users/org-k', 404],
    ]),
  });
  const result = f.run([], { HEALTH_CHECK_RUN_URL: RUN });
  assert.equal(result.status, 1, result.stderr);
  const tomb = f.json('data/lifecycle/records.json');
  const bySlug = Object.fromEntries(tomb.map(record => [record.slug, record]));
  assert.equal(tomb.length, 5);
  assert.deepEqual(bySlug.old, old);
  // The owner ID comes from the repository response, from data/avatars.json, and from the
  // users API in that order.
  const { removedDate, checkedDate, ...archived } = bySlug.archived;
  assert.match(removedDate, date);
  assert.match(checkedDate, date);
  assert.deepEqual(archived, {
    slug: 'archived', ownerAvatarId: 1001, catalogSlug: 'archived', name: 'Archived one', repo: 'https://github.com/org-a/archived', category: 'agents',
    listedDate: '2026-01-02', listedSource: `https://github.com/test/landscape/commit/${f.first}`,
    outcome: 'archived', removalSource: RUN, checked: { state: 'archived', fullName: 'Org-A/Archived', redirected: false },
  });
  const gone = (slug, owner, ownerAvatarId) => ({
    slug, ownerAvatarId, catalogSlug: slug, name: slug, repo: `https://github.com/${owner}`, category: 'agents',
    listedDate: '2026-01-02', listedSource: `https://github.com/test/landscape/commit/${f.first}`,
    outcome: 'gone', removedDate, removalSource: RUN, checked: { state: '404' }, checkedDate,
  });
  assert.deepEqual(bySlug.missing, gone('missing', 'org-m/missing', 1002));
  assert.deepEqual(bySlug.vanished, gone('vanished', 'org-u/vanished', 1003));
  // A proposal becomes the removal, and keeps what was sourced by hand.
  assert.deepEqual(bySlug.proposed, {
    ...proposed, listedDate: '2026-01-02', listedSource: `https://github.com/test/landscape/commit/${f.first}`,
    outcome: 'archived', removedDate, removalSource: RUN, checked: { state: 'archived', fullName: 'org-k/proposed', redirected: false }, checkedDate,
  });
  assert.deepEqual(Object.keys(bySlug.proposed), Object.keys(proposed));
  // The avatar entries of the removed owners are still dropped; org-a stays for the kept project.
  assert.deepEqual(f.json('data/avatars.json'), { 'org-a': 1001 });
});

test('health-check --link-tomb-records cites the pull request and its creation date', (t) => {
  // The pull request was created on 2026-02-03. Both records were proposed on 2026-04-05.
  const proposed = (slug, listedDate) => ({ slug, outcome: 'archived', listedDate, removedDate: '2026-04-05', removalSource: null });
  for (const runUrl of [RUN, '']) {
    const f = fixture(t, {
      projects: { archived: { repo: 'https://github.com/org-a/archived' }, gone: { repo: 'https://github.com/org-a/gone' }, kept: { repo: 'https://github.com/org-a/kept' } },
      records: [
        { slug: 'old', outcome: 'archived', removedDate: '2025-06-01', removalSource: 'https://github.com/test/landscape/pull/1' },
        { ...proposed('earlier', '2026-01-01'), removalSource: runUrl || null },
        { ...proposed('later', '2026-03-01'), removalSource: runUrl || null },
      ],
      responses: Object.fromEntries([
        repo('org-a/archived', { archived: true }), repo('org-a/gone', 404), repo('org-a/kept'),
        ['https://api.github.com/repos/test/landscape/pulls/7', { html_url: PULL, created_at: '2026-02-03T23:30:00Z' }],
      ]),
    });
    // The flag without a URL is an error, not a scan that would remove projects.
    const missing = f.run(['--link-tomb-records']);
    assert.equal(missing.status, 2, missing.stderr);
    assert.match(missing.stderr, /needs the URL of the pull request/);
    assert.ok(f.exists('data/projects/archived.en.md'));
    assert.equal(f.run([], { HEALTH_CHECK_RUN_URL: runUrl }).status, 1);
    // A link that is not a pull request is refused instead of written.
    assert.equal(f.run(['--link-tomb-records', 'https://github.com/test/landscape'], { HEALTH_CHECK_RUN_URL: runUrl }).status, 2);
    // A dry run reports the links and writes nothing.
    const before = fs.readFileSync(path.join(f.root, 'data/lifecycle/records.json'), 'utf8');
    assert.equal(f.run(['--link-tomb-records', PULL, '--dry-run'], { HEALTH_CHECK_RUN_URL: runUrl }).status, 0);
    assert.equal(fs.readFileSync(path.join(f.root, 'data/lifecycle/records.json'), 'utf8'), before);
    const result = f.run(['--link-tomb-records', PULL], { HEALTH_CHECK_RUN_URL: runUrl });
    assert.equal(result.status, 0, result.stderr);
    const tomb = f.json('data/lifecycle/records.json');
    // A project listed after the pull request was opened keeps the day its removal was proposed.
    assert.deepEqual(tomb.map(record => [record.slug, record.removedDate, record.removalSource]), [
      ['old', '2025-06-01', 'https://github.com/test/landscape/pull/1'],
      ['earlier', '2026-02-03', PULL],
      ['later', '2026-04-05', PULL],
      ['archived', '2026-02-03', PULL],
      ['gone', '2026-02-03', PULL],
    ]);
    assert.deepEqual(Object.keys(tomb.find(record => record.slug === 'archived')), ['slug', 'catalogSlug', 'name', 'repo', 'category', 'listedDate', 'listedSource', 'outcome', 'removedDate', 'removalSource', 'checked', 'checkedDate']);
  }
});

test('health-check never dates a removal before a listing that is a day ahead of UTC', (t) => {
  // The first commit was made at 03:04 on 2 January in UTC+8, which is still 1 January in
  // UTC. The run and the pull request are on that UTC day, one minute after the listing.
  const f = fixture(t, {
    history: true, clock: '2026-01-01T19:05:05Z',
    projects: { archived: { repo: 'https://github.com/org-a/archived' } },
    responses: Object.fromEntries([
      repo('org-a/archived', { archived: true }),
      ['https://api.github.com/repos/test/landscape/pulls/7', { html_url: PULL, created_at: '2026-01-01T23:30:00Z' }],
    ]),
  });
  assert.equal(f.run([], { HEALTH_CHECK_RUN_URL: RUN }).status, 1);
  let [record] = f.json('data/lifecycle/records.json');
  assert.deepEqual([record.listedDate, record.removedDate, record.checkedDate], ['2026-01-02', '2026-01-02', '2026-01-01']);
  assert.equal(f.run(['--link-tomb-records', PULL], { HEALTH_CHECK_RUN_URL: RUN }).status, 0);
  [record] = f.json('data/lifecycle/records.json');
  assert.deepEqual([record.removedDate, record.removalSource], ['2026-01-02', PULL]);
});
