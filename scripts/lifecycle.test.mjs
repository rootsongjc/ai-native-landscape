import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { buildLandscapeIndex } from './lib.mjs';

const entries = JSON.parse(fs.readFileSync('data/lifecycle/records.json', 'utf8'));
const date = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

test('lifecycle records are sourced, unique, bilingual, dated and separated from the catalog', () => {
  assert.equal(new Set(entries.map(entry => entry.slug)).size, entries.length);
  for (const entry of entries) {
    assert.match(entry.slug, /^[a-z0-9-]+$/);
    assert.ok(entry.name && entry.repo && entry.category && entry.listedSource && entry.removalSource);
    assert.ok(date(entry.listedDate));
    assert.ok(date(entry.checkedDate));
    assert.ok(['archived', 'available', '404', 'disabled', 'not checked'].includes(entry.checked.state));
    assert.ok(['archived', 'gone', 'removed', 'proposed'].includes(entry.outcome));
    if (entry.outcome === 'proposed') {
      assert.ok(['archived', 'gone'].includes(entry.proposalReason), `${entry.slug} needs a valid proposal reason`);
    } else {
      assert.ok(!Object.hasOwn(entry, 'proposalReason'), `${entry.slug} must not have a proposal reason`);
    }
    if (entry.note) assert.ok(entry.note.en && entry.note.zh && entry.noteSource);
    if (entry.successor) assert.ok(entry.successor.en && entry.successor.zh && entry.successor.source);
    if (entry.firstFlag) assert.ok(date(entry.firstFlag.date) && entry.firstFlag.source);
    for (const lang of ['en', 'zh']) {
      const file = `data/projects/${entry.catalogSlug}.${lang}.md`;
      if (entry.outcome === 'proposed') {
        assert.equal(entry.removedDate, null);
        assert.ok(fs.existsSync(file));
      } else {
        assert.ok(date(entry.removedDate));
        assert.ok(entry.removedDate >= entry.listedDate);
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

test('adding a lifecycle record cannot change landscape counts or index contents', () => {
  const before = buildLandscapeIndex();
  const file = 'data/lifecycle/__count-test.json';
  try {
    fs.writeFileSync(file, JSON.stringify({ slug: '__lifecycle-only__' }), { flag: 'wx' });
    const after = buildLandscapeIndex();
    assert.equal(after.projectCount, before.projectCount);
    assert.deepEqual(after.projects.map(project => project.slug), before.projects.map(project => project.slug));
    assert.deepEqual(Object.fromEntries(Object.entries(after.byCategory).map(([k, v]) => [k, v.length])), Object.fromEntries(Object.entries(before.byCategory).map(([k, v]) => [k, v.length])));
  } finally { fs.rmSync(file, { force: true }); }
});

test('both Tomb pages render records and the empty state', { timeout: 30000 }, async () => {
  const fixture = 'src/pages/tomb-empty-test.astro';
  fs.writeFileSync(fixture, "---\nimport TombPage from '../components/TombPage.astro';\n---\n<TombPage entries={[]} />\n", { flag: 'wx' });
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
      assert.match(html, /Vinay-Umrethe\/heretic/);
    }
    for (const route of ['/lifecycle/', '/zh/lifecycle/']) {
      assert.equal((await fetch(`http://127.0.0.1:${port}${route}`)).status, 404);
    }
  } finally {
    server.kill();
    fs.rmSync(fixture, { force: true });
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
    const redirects = fs.readFileSync(`${out}/_redirects`, 'utf8');
    assert.doesNotMatch(redirects, /^\/(?:zh\/)?tomb\/?\s/m);
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
});
