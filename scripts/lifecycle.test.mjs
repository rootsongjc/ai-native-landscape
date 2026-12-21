import test from 'node:test';
import { privateSourceLinks } from './public-source-links.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { runInNewContext } from 'node:vm';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const entries = JSON.parse(fs.readFileSync('data/lifecycle/records.json', 'utf8'));
const date = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const noRemovalDate = value => value === null || value === undefined;
const avatarExceptions = {};

test('lifecycle records are sourced, unique, bilingual, dated and separated from the catalog', () => {
  assert.equal(new Set(entries.map(entry => entry.slug)).size, entries.length);
  for (const entry of entries) {
    assert.match(entry.slug, /^[a-z0-9-]+$/);
    assert.ok(entry.name && entry.repo && entry.category && entry.removalSource);
    // A listing that the Git history cannot date is left empty, never guessed.
    assert.ok(entry.listedDate ? date(entry.listedDate) && entry.listedSource : noRemovalDate(entry.listedSource), `${entry.slug} needs a listing date with its source, or neither`);
    assert.ok(date(entry.checkedDate));
    assert.ok(['archived', 'available', '404', 'disabled', 'not checked'].includes(entry.checked.state));
    assert.ok(['archived', 'gone', 'removed', 'proposed'].includes(entry.outcome));
    if (entry.outcome === 'proposed') {
      if (Object.hasOwn(entry, 'proposalReason')) {
        assert.ok(['archived', 'gone', 'inactive', 'end-of-life'].includes(entry.proposalReason), `${entry.slug} needs a valid proposal reason`);
      }
    } else {
      assert.ok(!Object.hasOwn(entry, 'proposalReason'), `${entry.slug} must not have a proposal reason`);
    }
    if (entry.note) assert.ok(entry.note.en && entry.note.zh && entry.noteSource);
    if (entry.successor) assert.ok(entry.successor.en && entry.successor.zh && entry.successor.source);
    if (entry.firstFlag) assert.ok(date(entry.firstFlag.date) && entry.firstFlag.source);
    for (const lang of ['en', 'zh']) {
      const file = `data/projects/${entry.catalogSlug}.${lang}.md`;
      if (entry.outcome === 'proposed') {
        assert.ok(noRemovalDate(entry.removedDate));
        assert.ok(fs.existsSync(file));
      } else {
        assert.ok(date(entry.removedDate));
        assert.ok(!entry.listedDate || entry.removedDate >= entry.listedDate);
        // Phoenix was a correction to a different project, not a file deletion.
        if (entry.slug === 'phoenix-elixir') {
          assert.ok(!fs.readFileSync(file, 'utf8').includes(entry.repo), `${file} still lists removed repository`);
        } else {
          assert.ok(!fs.existsSync(file), `${file} still exists`);
        }
      }
    }
  }
});

test('removed records have a GitHub owner avatar ID or a documented exception', () => {
  for (const entry of entries) {
    if (entry.ownerAvatarId !== undefined) {
      assert.ok(Number.isSafeInteger(entry.ownerAvatarId) && entry.ownerAvatarId > 0, `${entry.slug} has an invalid owner avatar ID`);
    } else if (entry.outcome !== 'proposed') {
      const reason = avatarExceptions[entry.slug];
      assert.ok(typeof reason === 'string' && reason.trim(), `${entry.slug} needs an owner avatar ID or a documented exception`);
    }
  }
});

test('proposed records can omit the removal date or set it to null', () => {
  assert.ok(noRemovalDate(undefined));
  assert.ok(noRemovalDate(null));
  assert.ok(!noRemovalDate('2026-12-03'));
  assert.ok(!noRemovalDate(''));
});

test('adding a lifecycle record cannot change landscape counts or index contents', () => {
  const root = fs.mkdtempSync(path.join(process.cwd(), '.tomb-isolation-'));
  try {
    const data = path.join(root, 'data');
    fs.mkdirSync(path.join(data, 'lifecycle'), { recursive: true });
    fs.symlinkSync(path.resolve('data/projects'), path.join(data, 'projects'), 'dir');
    for (const name of ['categories.yaml', 'signals.json']) {
      fs.symlinkSync(path.resolve('data', name), path.join(data, name));
    }
    const file = path.join(data, 'lifecycle', 'records.json');
    const moduleUrl = pathToFileURL(path.resolve('scripts/lib.mjs')).href;
    const code = `import { buildLandscapeIndex } from ${JSON.stringify(moduleUrl)}; const x = buildLandscapeIndex(); console.log(JSON.stringify({ count: x.projectCount, slugs: x.projects.map(p => p.slug), categories: Object.fromEntries(Object.entries(x.byCategory).map(([k, v]) => [k, v.length])) }));`;
    const index = () => {
      const child = spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: root, encoding: 'utf8' });
      assert.equal(child.status, 0, child.stderr);
      return JSON.parse(child.stdout);
    };
    fs.writeFileSync(file, JSON.stringify(entries));
    const before = index();
    const added = { ...entries[0], slug: 'test-lifecycle-only', catalogSlug: 'test-lifecycle-only', name: 'Test lifecycle only', repo: 'https://github.com/example/test-lifecycle-only' };
    fs.writeFileSync(file, JSON.stringify([...entries, added]));
    assert.deepEqual(index(), before);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('Tomb outcome filters show the selected group, empty state and all records', () => {
  const groups = [{ tombGroup: 'archived', count: '2' }, { tombGroup: 'gone', count: '1' }, { tombGroup: 'proposed', count: '0' }, { tombGroup: 'removed', count: '1' }].map(dataset => ({ dataset, hidden: Number(dataset.count) === 0 }));
  const filters = ['all', 'archived', 'gone', 'proposed', 'removed'].map(key => ({
    dataset: { tombFilter: key }, attrs: {},
    addEventListener(type, handler) { this.click = handler; },
    setAttribute(name, value) { this.attrs[name] = value; },
    removeAttribute(name) { delete this.attrs[name]; },
  }));
  const empty = { hidden: true };
  const root = { querySelectorAll: selector => selector === '[data-tomb-filter]' ? filters : groups, querySelector: () => empty };
  const source = fs.readFileSync('src/components/TombPage.astro', 'utf8').match(/<script>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(source);
  runInNewContext(source, { document: { querySelector: () => root } });
  const click = key => filters.find(filter => filter.dataset.tombFilter === key).click({ preventDefault() {} });
  click('gone');
  assert.deepEqual(groups.filter(group => !group.hidden).map(group => group.dataset.tombGroup), ['gone']);
  assert.equal(filters.find(filter => filter.dataset.tombFilter === 'gone').attrs['aria-current'], 'true');
  click('proposed');
  assert.ok(groups.every(group => group.hidden));
  assert.equal(empty.hidden, false);
  click('all');
  assert.deepEqual(groups.filter(group => !group.hidden).map(group => group.dataset.tombGroup), ['archived', 'gone', 'removed']);
  assert.equal(empty.hidden, true);
});

test('both Tomb pages render records and the empty state', { timeout: 30000 }, async () => {
  const fixture = 'src/pages/tomb-empty-test.astro';
  fs.writeFileSync(fixture, "---\nimport TombPage from '../components/TombPage.astro';\n---\n<TombPage entries={[]} />\n", { flag: 'wx' });
  const casesFixtures = ['en', 'zh'].map(lang => `src/pages/tomb-cases-${lang}-test.astro`);
  const base = { repo: 'https://example.test/repo', category: 'agents', listedDate: '2026-01-01', listedSource: 'https://example.test/listed', removedDate: null, checked: { state: 'available' }, checkedDate: '2026-12-03' };
  const cases = [
    { ...base, name: 'Missing lifecycle dates and an unusually long project name for responsive wrapping', outcome: 'archived', listedDate: null, removedDate: null, checked: { state: '404' }, removalSource: 'https://example.test/removal-missing' },
    { ...base, name: 'Archived case', outcome: 'proposed', proposalReason: 'archived', ownerAvatarId: 12345, removalSource: 'https://example.test/owner/repo/pull/42' },
    { ...base, name: 'Gone case', outcome: 'proposed', proposalReason: 'gone', removalSource: 'https://example.test/owner/repo/issues/99?ref=test' },
    { ...base, name: 'Inactive case', outcome: 'proposed', proposalReason: 'inactive', removalSource: 'https://example.test/owner/repo/pull/44/' },
    { ...base, name: 'End case', outcome: 'proposed', proposalReason: 'end-of-life', removalSource: 'https://example.test/owner/repo/pull/45' },
    { ...base, name: 'Unknown case', outcome: 'proposed', removalSource: 'https://example.test/proposal' },
    { ...base, name: 'Removed case', outcome: 'removed', removedDate: '2026-11-25', removalSource: 'https://example.test/removal', noteSource: 'https://example.test/note', note: { en: 'Reason from source.', zh: '来自来源的原因。' } },
    { ...base, name: 'Same source case', outcome: 'removed', removedDate: '2026-11-25', removalSource: 'https://example.test/shared', noteSource: 'https://example.test/shared', note: { en: 'Same source reason.', zh: '同一来源原因。' } },
  ];
  for (const [index, lang] of ['en', 'zh'].entries()) {
    fs.writeFileSync(casesFixtures[index], `---\nimport TombPage from '../components/TombPage.astro';\nconst entries = ${JSON.stringify(cases)};\n---\n<TombPage entries={entries} lang="${lang}" />\n`, { flag: 'wx' });
  }
  const listener = createServer();
  await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve));
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  const server = spawn(process.execPath, ['node_modules/astro/bin/astro.mjs', 'dev', '--host', '127.0.0.1', '--port', String(port), '--ignore-lock'], { stdio: 'ignore' });
  try {
    let response;
    for (let i = 0; i < 80; i++) {
      try { response = await fetch(`http://127.0.0.1:${port}/tomb-empty-test/`); if (response.ok) break; } catch {}
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    assert.ok(response?.ok, 'Astro development server did not start');
    assert.match(await response.text(), /No Tomb records yet/);
    for (const route of ['/tomb/', '/zh/tomb/']) {
      const res = await fetch(`http://127.0.0.1:${port}${route}`);
      assert.equal(res.status, 200);
      const html = await res.text();
      assert.match(html, /Heretic/);
      assert.ok(html.includes('https://github.com/p-e-w/heretic/issues/601'));
      assert.deepEqual(privateSourceLinks(html), []);
      assert.match(html, /Vinay-Umrethe\/heretic/);
    }
    for (const route of ['/lifecycle/', '/zh/lifecycle/']) {
      assert.equal((await fetch(`http://127.0.0.1:${port}${route}`)).status, 404);
    }
    for (const lang of ['en', 'zh']) {
      const res = await fetch(`http://127.0.0.1:${port}/tomb-cases-${lang}-test/`);
      assert.equal(res.status, 200);
      const articles = (await res.text()).match(/<article\b[\s\S]*?<\/article>/g) || [];
      const article = name => { const result = articles.find(item => item.includes(name)); assert.ok(result, name); return result; };
      assert.ok(article('Archived case').includes(lang === 'zh' ? '仓库已归档' : 'repository archived'), article('Archived case'));
      assert.ok(article('Archived case').includes('#42'));
      assert.ok(article('Archived case').includes('https://avatars.githubusercontent.com/u/12345?s=96&amp;v=4'));
      assert.ok(!article('Unknown case').includes('<img'));
      assert.ok(article('Gone case').includes(lang === 'zh' ? '仓库返回 404' : 'repository returned 404'));
      assert.ok(article('Gone case').includes('#99'));
      assert.ok(article('Inactive case').includes(lang === 'zh' ? '项目不活跃' : 'project inactive'));
      assert.ok(article('End case').includes(lang === 'zh' ? '项目已宣布终止' : 'project announced end of life'));
      assert.ok(article('Unknown case').includes(lang === 'zh' ? '原因未记录' : 'reason not recorded'));
      assert.ok(article('Unknown case').includes(lang === 'zh' ? '提议来源' : 'Proposal source'));
      const missing = article('Missing lifecycle dates');
      assert.ok(missing.includes(lang === 'zh' ? '仓库不可访问' : 'Repository unavailable'));
      assert.ok(missing.includes(lang === 'zh' ? '上游归档：未知' : 'Upstream archive: unknown'));
      assert.equal((missing.match(new RegExp(lang === 'zh' ? '>未记录' : '>Not recorded', 'g')) || []).length, 3);
      assert.ok(!missing.includes('href="https://example.test/repo"'));
      assert.ok(!missing.includes('datetime="null"'));
      const primary = article('Archived case').match(/<a\b[^>]*class="tomb-card__top"[\s\S]*?<\/a>/)?.[0];
      assert.ok(primary?.includes('href="https://example.test/repo"'));
      assert.equal((primary.match(/<a\b/g) || []).length, 1);
      assert.ok(primary.includes('tomb-card__external'));
      assert.ok(!primary.includes('tomb-card__cta'));
      assert.ok(article('Archived case').includes(lang === 'zh' ? '目录首次标记项目状态的日期，不代表上游归档日期' : 'First catalog status flag, not the upstream archive date'));
      assert.ok(article('Archived case').includes(lang === 'zh' ? '>收录</span>' : '>Listed</span>'));
      const removed = article('Removed case');
      assert.equal((removed.match(/https:\/\/example\.test\/note/g) || []).length, 1);
      assert.equal((removed.match(/https:\/\/example\.test\/removal/g) || []).length, 1);
      assert.equal((removed.match(new RegExp(lang === 'zh' ? '来自来源的原因' : 'Reason from source', 'g')) || []).length, 1);
      assert.equal((article('Same source case').match(/https:\/\/example\.test\/shared/g) || []).length, 1);
    }
  } finally {
    server.kill();
    fs.rmSync(fixture, { force: true });
    for (const path of casesFixtures) fs.rmSync(path, { force: true });
  }
});

test('build emits the Tomb routes and accessible, consistently named map exports', { timeout: 60000 }, () => {
  const out = fs.mkdtempSync('.tomb-build-');
  try {
    const build = spawnSync(process.execPath, ['node_modules/astro/bin/astro.mjs', 'build', '--outDir', out], { encoding: 'utf8' });
    assert.equal(build.status, 0, build.stderr || build.stdout);
    for (const prefix of ['', 'zh/']) {
      assert.ok(fs.existsSync(`${out}/${prefix}tomb/index.html`));
      assert.ok(!fs.existsSync(`${out}/${prefix}lifecycle/index.html`));
      const html = fs.readFileSync(`${out}/${prefix}index.html`, 'utf8');
      assert.equal((html.match(/<h1(?:\s|>)/g) || []).length, 1);
      assert.match(html, /<h2[^>]*id="lmap-title"[^>]*class="sr-only"/);
      const title = prefix ? 'AI 原生全景图' : 'AI Native Landscape';
      assert.ok(html.includes(`"title":"${title}"`), `map export title missing for ${prefix || 'en'}`);
    }
    // Check every emitted page and text asset, including both Tomb routes.
    for (const entry of fs.readdirSync(out, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile() || !/\.(?:html|json|xml|txt|[cm]?js|css)$/i.test(entry.name)) continue;
      const file = path.join(entry.parentPath, entry.name);
      assert.deepEqual(privateSourceLinks(fs.readFileSync(file, 'utf8')), [], file);
    }
    const redirects = fs.readFileSync(`${out}/_redirects`, 'utf8');
    assert.doesNotMatch(redirects, /^\/(?:zh\/)?tomb\/?\s/m);
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});
