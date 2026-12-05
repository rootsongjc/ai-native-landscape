import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { MARKER, catalogChange, computeImpact, guideUrl, parseNameStatus, renderImpact, repositoryName, slugOf, upsertComment } from './ecosystem-impact.mjs';
import { createGitHubClient } from './github-client.mjs';

// Invented IDs, repositories and API addresses only; no test reaches the network.
const API = 'https://api.test';
const GUIDE = 'https://github.com/acme/landscape/blob/main/docs/ecosystem-maintenance.md';
const COMMIT = 'c'.repeat(40);
const bilingual = text => ({ en: text, zh: `测试：${text}` });
const edge = (id, source, target) => ({
  id, source, target, type: 'integration', direction: 'directed', purpose: bilingual('purpose'), conditions: bilingual('conditions'),
  evidence: [{ url: `https://github.com/acme/${source}/blob/${COMMIT}/README.md#L1`, summary: bilingual('quote'), verifiedOn: '2026-11-01' }],
});
const baseEcosystem = () => ({
  version: 1, capabilities: { runtime: bilingual('Runtime') },
  projects: { kept: ['runtime'], gone: ['runtime'], old: ['runtime'], stays: ['runtime'] },
  relationships: [edge('kept-gone', 'kept', 'gone'), edge('kept-old', 'kept', 'old'), edge('old-stays', 'old', 'stays'), edge('kept-stays', 'kept', 'stays')],
});
const cleanEcosystem = () => ({
  version: 1, capabilities: { runtime: bilingual('Runtime') },
  projects: { kept: ['runtime'], renamed: ['runtime'], stays: ['runtime'], linked: ['runtime'] },
  relationships: [edge('kept-renamed', 'kept', 'renamed'), edge('renamed-stays', 'renamed', 'stays'), edge('kept-stays', 'kept', 'stays'), edge('linked-kept', 'linked', 'kept')],
});
const change = (status, file, from) => from ? { status, path: file, from } : { status, path: file };
const changes = [
  change('R', 'data/projects/renamed.en.md', 'data/projects/old.en.md'), change('R', 'data/projects/renamed.zh.md', 'data/projects/old.zh.md'),
  change('D', 'data/projects/gone.en.md'), change('D', 'data/projects/gone.zh.md'),
  change('A', 'data/projects/new.en.md'), change('A', 'data/projects/new.zh.md'),
  change('A', 'data/projects/linked.en.md'), change('A', 'data/projects/linked.zh.md'),
  change('M', 'data/projects/kept.en.md'), change('M', 'README.md'),
];
const baseSlugs = new Set(['kept', 'gone', 'old', 'stays']);
const headSlugs = new Set(['kept', 'stays', 'new', 'linked', 'renamed']);

test('the name-status output of git is read exactly, renames included', () => {
  const parsed = parseNameStatus(['R100\0data/projects/old.en.md\0data/projects/renamed.en.md', 'M\0data/projects/kept.en.md', 'D\0data/projects/gone.zh.md', 'C75\0data/projects/old.en.md\0data/projects/copy.md', ''].join('\0'));
  assert.deepEqual(parsed, [
    { status: 'R', path: 'data/projects/renamed.en.md', from: 'data/projects/old.en.md' },
    { status: 'M', path: 'data/projects/kept.en.md' },
    { status: 'D', path: 'data/projects/gone.zh.md' },
    { status: 'C', path: 'data/projects/copy.md', from: 'data/projects/old.en.md' },
  ]);
  assert.equal(slugOf('data/projects/9router.en.md'), '9router');
  assert.equal(slugOf('data/projects/README.md'), null);
  assert.equal(slugOf('docs/projects/x.en.md'), null);
});

test('added, removed and renamed projects are told apart, and a rename is not an add and a delete', () => {
  assert.deepEqual(catalogChange({ baseSlugs, headSlugs, changes }), {
    added: ['linked', 'new'], removed: ['gone'], renamed: [{ from: 'old', to: 'renamed' }],
  });
  // Without similarity git reports a new name as one added and one deleted file: that is what it is.
  const unsimilar = changes.map(entry => entry.status === 'R' ? change('A', entry.path) : entry).concat([change('D', 'data/projects/old.en.md'), change('D', 'data/projects/old.zh.md')]);
  assert.deepEqual(catalogChange({ baseSlugs, headSlugs, changes: unsimilar }), {
    added: ['linked', 'new', 'renamed'], removed: ['gone', 'old'], renamed: [],
  });
  assert.deepEqual(catalogChange({ baseSlugs, headSlugs: baseSlugs, changes: [] }), { added: [], removed: [], renamed: [] });
});

test('a clean change lists every project with the relationships that touch it, and a new project without any as information', () => {
  const impact = computeImpact({ baseSlugs, headSlugs, changes, baseEcosystem: baseEcosystem(), headEcosystem: cleanEcosystem() });
  assert.deepEqual(impact.errors, [], 'the same validator as npm run validate finds nothing');
  assert.deepEqual(impact.added, [
    { slug: 'linked', relationships: ['linked-kept'], capabilities: ['runtime'], uncurated: false },
    { slug: 'new', relationships: [], capabilities: [], uncurated: true },
  ], 'a new project without relationships is reported, not failed');
  assert.deepEqual(impact.removed, [{ slug: 'gone', relationships: ['kept-gone'], remaining: [], errors: [] }]);
  assert.deepEqual(impact.renamed, [{ from: 'old', to: 'renamed', capabilities: ['runtime'], relationships: ['kept-old', 'old-stays'], dropped: [], remaining: [], errors: [] }]);
  assert.deepEqual(impact.edges, { added: ['kept-renamed', 'linked-kept', 'renamed-stays'], removed: ['kept-gone', 'kept-old', 'old-stays'], changed: [] }, 'edges are told apart by ID, so a renamed one shows as removed and added');
  assert.equal(impact.ecosystemChanged, true);

  const text = renderImpact(impact, { guide: GUIDE });
  assert.ok(text.startsWith(`${MARKER}\n## Ecosystem impact\n`));
  assert.ok(text.includes('### Added projects (2)\n\n- `linked`: 1 relationship (`linked-kept`); capabilities: `runtime`.\n- `new`: 0 relationships. No curated relationship yet: this is information, not a problem.'), text);
  assert.match(text, /### Removed projects \(1\)\n\n- `gone`: 1 relationship \(`kept-gone`\) in the base revision\. None remains in the ecosystem data\./);
  assert.match(text, /### Renamed projects \(1\)\n\n- `old` to `renamed`: 2 relationships in the base revision \(`kept-old`, `old-stays`\)\. 2 relationships name `renamed` now\./);
  assert.match(text, /- Added \(3\): `kept-renamed`, `linked-kept`, `renamed-stays`\n- Removed \(3\): `kept-gone`, `kept-old`, `old-stays`\n- Changed \(0\): none/);
  assert.match(text, /Validation: no error in the ecosystem data of this pull request\./);
  assert.doesNotMatch(text, /—/, 'no em dash in a comment published under the project name');
});

test('a removal or a rename that leaves its relationships behind is a validation error, named per project', () => {
  const impact = computeImpact({ baseSlugs, headSlugs, changes, baseEcosystem: baseEcosystem(), headEcosystem: baseEcosystem() });
  assert.deepEqual(impact.errors, [
    'Unknown project ID: gone', 'Unknown project ID: old', 'kept-gone: dangling project ID gone',
    'kept-old: dangling project ID old', 'old-stays: dangling project ID old',
  ]);
  assert.deepEqual(impact.removed, [{ slug: 'gone', relationships: ['kept-gone'], remaining: ['kept-gone'], errors: ['Unknown project ID: gone', 'kept-gone: dangling project ID gone'] }]);
  const [renamed] = impact.renamed;
  assert.deepEqual([renamed.relationships, renamed.dropped, renamed.remaining], [['kept-old', 'old-stays'], ['kept-old', 'old-stays'], ['kept-old', 'old-stays']]);
  assert.equal(renamed.errors.length, 3);
  assert.match(renderImpact(impact, { guide: GUIDE }), /- `gone`: 1 relationship \(`kept-gone`\) in the base revision\. 1 relationship still names it and must be removed with it: `kept-gone`\./);
  assert.match(renderImpact(impact), /- `old` to `renamed`: 2 relationships in the base revision \(`kept-old`, `old-stays`\)\. 0 relationships name `renamed` now\. Not carried over: `kept-old`, `old-stays`\. 2 relationships still name `old`: `kept-old`, `old-stays`\./);
  assert.match(renderImpact(impact, { guide: GUIDE }), /### Validation \(5 errors\)\n\n- Unknown project ID: gone\n/);
  // The command fails on exactly these errors and on nothing else: a missing file is one too.
  assert.deepEqual(computeImpact({ baseSlugs, headSlugs, changes, baseEcosystem: null, headEcosystem: null }).errors, ['data/ecosystem.json is missing']);
  // A validator of its own can be injected; the default is the one `npm run validate` runs.
  const lenient = computeImpact({ baseSlugs, headSlugs, changes, baseEcosystem: baseEcosystem(), headEcosystem: baseEcosystem(), validate: () => ['one custom error'] });
  assert.deepEqual(lenient.errors, ['one custom error']);
  assert.deepEqual(lenient.removed[0].errors, []);
});

test('a relationship between two renamed projects is carried, and an undirected one may swap its ends', () => {
  const base = { ...baseEcosystem(), relationships: [
    { ...edge('a-b', 'a', 'b'), type: 'co-use', direction: 'undirected' }, edge('c-a', 'c', 'a'), edge('b-d', 'b', 'd'),
  ] };
  base.projects = { a: ['runtime'], b: ['runtime'], c: ['runtime'], d: ['runtime'] };
  const slugs = new Set(['a', 'b', 'c', 'd']);
  const renamedFiles = [change('R', 'data/projects/x.en.md', 'data/projects/a.en.md'), change('R', 'data/projects/y.en.md', 'data/projects/b.en.md')];
  const head = { ...structuredClone(base), relationships: [
    { ...edge('y-x', 'y', 'x'), type: 'co-use', direction: 'undirected' }, edge('c-x', 'c', 'x'), edge('y-d', 'y', 'd'),
  ] };
  head.projects = { x: ['runtime'], y: ['runtime'], c: ['runtime'], d: ['runtime'] };
  const impact = computeImpact({ baseSlugs: slugs, headSlugs: new Set(['x', 'y', 'c', 'd']), changes: renamedFiles, baseEcosystem: base, headEcosystem: head });
  assert.deepEqual(impact.errors, []);
  assert.deepEqual(impact.renamed.map(project => [project.from, project.to, project.dropped, project.remaining]), [
    ['a', 'x', [], []], ['b', 'y', [], []],
  ], 'a to b is carried as x to y, and the undirected edge is found with its ends swapped');
  // A directed edge that is reversed is not the same relationship.
  const reversed = { ...head, relationships: [edge('x-c', 'x', 'c'), edge('y-d', 'y', 'd'), { ...edge('y-x', 'y', 'x'), type: 'co-use', direction: 'undirected' }] };
  const lost = computeImpact({ baseSlugs: slugs, headSlugs: new Set(['x', 'y', 'c', 'd']), changes: renamedFiles, baseEcosystem: base, headEcosystem: reversed });
  assert.deepEqual(lost.renamed[0].dropped, ['c-a'], 'the direction of a directed edge matters');
});

test('a document whose relationships are not an array is reported, not thrown', () => {
  const broken = { ...cleanEcosystem(), relationships: {} };
  const impact = computeImpact({ baseSlugs, headSlugs, changes, baseEcosystem: { projects: {}, relationships: 'none' }, headEcosystem: broken });
  assert.ok(impact.errors.includes('Relationships must be an array'));
  assert.deepEqual(impact.edges, { added: [], removed: [], changed: [] });
  assert.match(renderImpact(impact, { guide: GUIDE }), /### Validation \(\d+ errors?\)\n\n(- [^\n]+\n)*- Relationships must be an array\n/, 'the report is written with every error, the container one included');
  const withoutId = computeImpact({ baseSlugs, headSlugs, changes, baseEcosystem: null, headEcosystem: { ...cleanEcosystem(), relationships: [{ id: 7, source: 'kept', target: 'stays' }] } });
  assert.ok(withoutId.edges.added.length === 1, 'an edge without a string ID does not break the ordering');
});

test('a project whose files changed and that has no relationship is listed as information', () => {
  const base = baseEcosystem();
  base.projects.stays = ['runtime'];
  const impact = computeImpact({ baseSlugs, headSlugs, changes: [...changes, change('M', 'data/projects/runner.en.md'), change('M', 'data/projects/kept.en.md')], baseEcosystem: base, headEcosystem: cleanEcosystem() });
  // runner has a relationship (kept-renamed names it); stays has one (renamed-stays); linked has one.
  assert.deepEqual(impact.edited, []);
  const uncurated = { ...cleanEcosystem(), relationships: cleanEcosystem().relationships.filter(item => !['renamed-stays', 'kept-stays'].includes(item.id)) };
  uncurated.projects = { ...uncurated.projects, stays: ['runtime'] };
  const withEdited = computeImpact({ baseSlugs, headSlugs, changes: [...changes, change('M', 'data/projects/stays.zh.md'), change('M', 'data/projects/new.en.md')], baseEcosystem: base, headEcosystem: uncurated });
  assert.deepEqual(withEdited.edited, ['stays'], 'new is an added project and is reported there, not twice');
  const text = renderImpact(withEdited, { guide: GUIDE });
  assert.match(text, /### Modified projects without a curated relationship \(1\)\n\n- `stays`: its files changed and it has no relationship\. This is information, not a problem\./);
  // Only a modified, uncurated project: nothing added, removed or renamed.
  const same = { ...cleanEcosystem(), projects: {}, relationships: [] };
  const alone = computeImpact({ baseSlugs: new Set(['solo']), headSlugs: new Set(['solo']), changes: [change('M', 'data/projects/solo.en.md')], baseEcosystem: same, headEcosystem: same });
  assert.deepEqual(alone.edited, ['solo']);
  assert.deepEqual(alone.errors, []);
  assert.match(renderImpact(alone, { guide: GUIDE }), /No project is added, removed or renamed in this pull request, and `data\/ecosystem\.json` is unchanged\.[\s\S]*### Modified projects without a curated relationship \(1\)/);
});

test('a change with no project reports that in one line, and long lists are cut', () => {
  const unchanged = computeImpact({ baseSlugs, headSlugs: baseSlugs, changes: [change('M', 'README.md')], baseEcosystem: baseEcosystem(), headEcosystem: baseEcosystem() });
  assert.equal(unchanged.ecosystemChanged, false);
  assert.match(renderImpact(unchanged, { guide: GUIDE }), /^<!-- landscape-ecosystem-impact -->\n## Ecosystem impact\n\nNo project is added, removed or renamed in this pull request, and `data\/ecosystem\.json` is unchanged\.\n/);
  assert.doesNotMatch(renderImpact(unchanged, { guide: GUIDE }), /### Relationships in this change|### Added projects/);
  const spokes = Array.from({ length: 35 }, (_, i) => `spoke-${i}`);
  const many = {
    version: 1, capabilities: { x: bilingual('x') },
    projects: Object.fromEntries(['hub', ...spokes].map(slug => [slug, ['x']])),
    relationships: spokes.map((spoke, i) => edge(`hub-${i}`, 'hub', spoke)),
  };
  const hub = computeImpact({ baseSlugs: new Set(), headSlugs: new Set(['hub', ...spokes]), changes: [change('A', 'data/projects/hub.en.md')], baseEcosystem: null, headEcosystem: many });
  const lines = renderImpact(hub, { guide: GUIDE }).split('\n');
  const projectLine = lines.find(line => line.startsWith('- `hub`:'));
  const addedLine = lines.find(line => line.startsWith('- Added (35)'));
  assert.equal((projectLine.match(/`hub-\d+`/g) || []).length, 30, 'a long list shows thirty IDs');
  assert.match(projectLine, /`hub-29`, and 5 more\); capabilities: `x`\.$/, 'and a count for the rest');
  assert.equal((addedLine.match(/`hub-\d+`/g) || []).length, 30);
  assert.match(addedLine, /, and 5 more$/);
  assert.doesNotMatch(lines.join('\n'), /### Validation/, 'nothing is wrong with a project that has many relationships');
});

test('the pull request keeps exactly one comment, edited in place', async () => {
  const listed = [{ id: 1, body: 'A review remark' }, { id: 5, body: `${MARKER}\nolder report` }, { id: 9, body: 'another remark' }, { id: 12, body: `${MARKER}\na duplicate from before` }];
  let comments = listed;
  const calls = [];
  const transport = async (url, init = {}) => {
    const method = init.method || 'GET';
    calls.push(`${method} ${url.pathname}${url.search}${init.body ? ` ${init.body}` : ''}`);
    const send = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    if (method === 'GET') return send(200, comments);
    if (method === 'DELETE') return new Response(null, { status: 204 }); // a deleted comment has no body
    return send(200, { id: 5, body: JSON.parse(init.body).body });
  };
  const client = createGitHubClient({ apiBase: API, token: 'secret', wait: async () => {}, transport });
  const report = { repository: 'acme/landscape', number: 7, body: 'new report' };
  assert.deepEqual(await upsertComment(client, report), { action: 'updated', notRemoved: [] });
  assert.deepEqual(calls, [
    'GET /repos/acme/landscape/issues/7/comments?per_page=100&page=1',
    'PATCH /repos/acme/landscape/issues/comments/5 {"body":"new report"}',
    'DELETE /repos/acme/landscape/issues/comments/12',
  ], 'the first report is edited in place, a review remark is left alone, and a duplicate report is removed');
  calls.length = 0;
  comments = [];
  assert.deepEqual(await upsertComment(client, report), { action: 'created', notRemoved: [] });
  assert.deepEqual(calls, ['GET /repos/acme/landscape/issues/7/comments?per_page=100&page=1', 'POST /repos/acme/landscape/issues/7/comments {"body":"new report"}']);
  // A read-only token on a fork cannot save: that is reported, not taken for success.
  const readOnly = { request: async (path, options = {}) => options.method ? { ok: false, status: 403 } : { ok: true, json: () => [] } };
  await assert.rejects(upsertComment(readOnly, report), /HTTP 403/);
  // The report is saved, but a duplicate that cannot be removed is named rather than forgotten.
  const refusing = createGitHubClient({ apiBase: API, token: 'secret', wait: async () => {}, transport: async (url, init = {}) => {
    if ((init.method || 'GET') === 'GET') return new Response(JSON.stringify(listed.filter(comment => comment.body.includes(MARKER))), { headers: { 'content-type': 'application/json' } });
    return new Response(null, { status: init.method === 'DELETE' ? 403 : 200 });
  } });
  assert.deepEqual(await upsertComment(refusing, report), { action: 'updated', notRemoved: [12] });
});

// The real command on a real temporary repository: no network, only git.
function repository() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'landscape-impact-'));
  const git = (...args) => spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
  const commit = message => git('-c', 'user.name=Test', '-c', 'user.email=test@example.test', 'commit', '-m', message, '--no-gpg-sign', '--quiet');
  const project = slug => `---\nname: ${slug}\nrepo: https://github.com/acme/${slug}\n---\n`;
  fs.mkdirSync(path.join(dir, 'data/projects'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
  for (const slug of ['a', 'b']) for (const lang of ['en', 'zh']) fs.writeFileSync(path.join(dir, `data/projects/${slug}.${lang}.md`), project(slug));
  const ecosystem = {
    version: 1, capabilities: { runtime: bilingual('Runtime') }, projects: { a: ['runtime'], b: ['runtime'] },
    relationships: [{ ...edge('a-b', 'a', 'b'), evidence: [{ url: 'https://docs.example.test/a/b', summary: bilingual('quote'), verifiedOn: '2026-11-01' }] }],
  };
  const writeEcosystem = data => fs.writeFileSync(path.join(dir, 'data/ecosystem.json'), JSON.stringify(data));
  writeEcosystem(ecosystem);
  git('init', '--quiet', '--initial-branch=main');
  git('add', '--all');
  commit('base');
  return { dir, git, commit, project, ecosystem, writeEcosystem };
}

const script = fileURLToPath(new URL('./ecosystem-impact.mjs', import.meta.url));
const run = (cwd, ...args) => spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8', env: { ...process.env, GITHUB_REPOSITORY: 'acme/landscape' } });

test('the job needs no installed package: the script and what it imports are built-ins and repository files', () => {
  const seen = new Set();
  const visit = file => {
    if (seen.has(file)) return;
    seen.add(file);
    const source = fs.readFileSync(file, 'utf8');
    for (const match of source.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)) {
      if (match[1].startsWith('node:')) continue;
      assert.ok(match[1].startsWith('.'), `${path.basename(file)} imports the package ${match[1]}, which the impact job does not install`);
      visit(path.resolve(path.dirname(file), match[1]));
    }
  };
  visit(script);
  assert.deepEqual([...seen].map(file => path.basename(file)).sort(), ['ecosystem-impact.mjs', 'ecosystem.mjs', 'github-client.mjs'],
    'src/lib/landscape.mjs is not among them: it imports marked and the data layer');
});

test('the repository comes from the environment, or from the origin remote of a local run', () => {
  assert.equal(repositoryName({ env: { GITHUB_REPOSITORY: 'acme/landscape' }, remote: () => 'anything' }), 'acme/landscape');
  for (const url of ['git@github.com:acme/landscape.git', 'https://github.com/acme/landscape.git', 'ssh://git@github.com/acme/landscape.git', 'https://github.com/acme/landscape']) {
    assert.equal(repositoryName({ env: {}, remote: () => url }), 'acme/landscape', url);
  }
  assert.throws(() => repositoryName({ env: {}, remote: () => 'https://gitlab.com/acme/landscape.git' }), /GITHUB_REPOSITORY is not set/);
  assert.equal(guideUrl('acme/landscape', 'main'), GUIDE);
});

test('the command reports a clean rename and a new project from a real diff', t => {
  const repo = repository();
  t.after(() => fs.rmSync(repo.dir, { recursive: true, force: true }));
  repo.git('switch', '--quiet', '-c', 'topic');
  for (const lang of ['en', 'zh']) {
    repo.git('mv', `data/projects/b.${lang}.md`, `data/projects/c.${lang}.md`);
    fs.writeFileSync(path.join(repo.dir, `data/projects/d.${lang}.md`), repo.project('d'));
  }
  repo.ecosystem.projects = { a: ['runtime'], c: ['runtime'] };
  repo.ecosystem.relationships[0].target = 'c';
  repo.writeEcosystem(repo.ecosystem);
  repo.git('add', '--all');
  repo.commit('rename and add');
  const clean = run(repo.dir, '--base', 'main', '--head', 'topic');
  assert.equal(clean.status, 0, clean.stderr);
  assert.match(clean.stdout, /- `d`: 0 relationships\. No curated relationship yet: this is information, not a problem\./);
  assert.match(clean.stdout, /- `b` to `c`: 1 relationship in the base revision \(`a-b`\)\. 1 relationship names `c` now\./);
  assert.match(clean.stdout, /Validation: no error/);

  repo.git('switch', '--quiet', '-c', 'dirty', 'main');
  repo.git('rm', '--quiet', 'data/projects/b.en.md', 'data/projects/b.zh.md');
  fs.writeFileSync(path.join(repo.dir, 'docs/note.md'), 'unrelated change\n');
  repo.git('add', '--all');
  repo.commit('remove b and leave its relationship');
  const dirty = run(repo.dir, '--base', 'main', '--head', 'dirty');
  assert.equal(dirty.status, 1, 'the command fails on a validation error');
  assert.match(dirty.stdout, /- `b`: 1 relationship \(`a-b`\) in the base revision\. 1 relationship still names it and must be removed with it: `a-b`\./);
  assert.match(dirty.stdout, /::error::a-b: dangling project ID b\n/, 'the failing error is also a workflow annotation');
  assert.equal(dirty.stderr, '');

  repo.git('switch', '--quiet', '-c', 'docs-only', 'main');
  fs.mkdirSync(path.join(repo.dir, 'docs'), { recursive: true }); // git removed the empty folder on checkout
  fs.writeFileSync(path.join(repo.dir, 'docs/note.md'), 'documentation only\n');
  repo.git('add', '--all');
  repo.commit('docs');
  const empty = run(repo.dir, '--base', 'main', '--head', 'docs-only');
  assert.equal(empty.status, 0, empty.stderr);
  assert.match(empty.stdout, /No project is added, removed or renamed in this pull request, and `data\/ecosystem\.json` is unchanged\./);
  assert.equal(run(repo.dir, '--base', 'main', '--head', 'docs-only', '--dry-run').status, 0, 'a dry run prints the report only');
  assert.equal(run(repo.dir, '--head', 'topic').status, 1, 'a missing --base is refused');
});
