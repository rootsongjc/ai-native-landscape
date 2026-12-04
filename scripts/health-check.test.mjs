import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

for (const dryRun of [false, true]) test(`health-check ${dryRun ? 'dry run preserves' : 'removal prunes'} ecosystem references`, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'landscape-health-'));
  try {
    fs.mkdirSync(path.join(root, 'scripts'), { recursive: true });
    fs.mkdirSync(path.join(root, 'data/projects'), { recursive: true });
    fs.copyFileSync(new URL('./health-check.mjs', import.meta.url), path.join(root, 'scripts/health-check.mjs'));
    for (const slug of ['archived', 'missing', 'kept', 'other']) for (const lang of ['en', 'zh']) {
      fs.writeFileSync(path.join(root, `data/projects/${slug}.${lang}.md`), `---\nname: ${slug}\nrepo: https://github.com/test/${slug}\n---\n`);
    }
    const ecosystem = {
      version: 1, capabilities: {}, projects: { archived: [], missing: [], kept: [], other: [] },
      relationships: [
        { source: 'archived', target: 'kept' },
        { source: 'kept', target: 'missing' },
        { source: 'kept', target: 'other' },
      ],
    };
    const file = path.join(root, 'data/ecosystem.json');
    fs.writeFileSync(file, JSON.stringify(ecosystem));
    fs.writeFileSync(path.join(root, 'mock.mjs'), `globalThis.fetch = async url => ({ status: url.endsWith('/missing') ? 404 : 200, ok: true, json: async () => ({archived:url.endsWith('/archived'),full_name:url.split('/repos/')[1]}) });`);
    const result = spawnSync(process.execPath, ['--import', path.join(root, 'mock.mjs'), path.join(root, 'scripts/health-check.mjs'), ...(dryRun ? ['--dry-run'] : [])], { env: { ...process.env, GITHUB_TOKEN: 'test', HEALTH_CHECK_REPORT: '' }, encoding: 'utf8' });
    assert.equal(result.status, 1, result.stderr);
    const actual = JSON.parse(fs.readFileSync(file));
    if (dryRun) assert.deepEqual(actual, ecosystem);
    else {
      assert.deepEqual(Object.keys(actual.projects), ['kept', 'other']);
      assert.deepEqual(actual.relationships, [{ source: 'kept', target: 'other' }]);
    }
    for (const lang of ['en', 'zh']) for (const slug of ['archived', 'missing']) assert.equal(fs.existsSync(path.join(root, `data/projects/${slug}.${lang}.md`)), dryRun);
    assert.ok(fs.existsSync(path.join(root, 'data/projects/kept.en.md')));
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
