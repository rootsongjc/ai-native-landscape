import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { privateSourceLinks } from './public-source-links.mjs';

test('private repository URL variants are blocked without blocking the public website', () => {
  const repo = 'rootsongjc/website';
  for (const url of [
    ...['pull/388', 'issues/359', 'commit/abc', 'blob/main/page.md', 'raw/main/page.md', ''].map(suffix => `https://github.com/${repo}/${suffix}`),
    `https://raw.githubusercontent.com/${repo}/main/page.md`,
    `https://raw.github.com/${repo}/main/page.md`,
    `https://api.github.com/repos/${repo}/commits/abc`,
    `https://media.githubusercontent.com/media/${repo}/main/image.png`,
    `https://codeload.github.com/${repo}/zip/main`,
    `https://github.com/${repo}.git`,
    `//www.github.com/${repo}#readme`,
    `https://GITHUB.com/${repo.toUpperCase()}/issues/1`,
    `https://github.com/${repo.replace('/', '%2F')}/pull/388`,
    `100% done\nhttps://github.com/${repo.replace('/', '%2F')}/pull/388`,
    `Invalid %ZZ and %FF\nhttps://github.com/${repo.replace('/', '%252F')}/pull/388`,
    `https://github.com/${repo.replace('/', '&#47;')}/pull/388`,
  ]) assert.equal(privateSourceLinks(url).length, 1, url);
  for (const url of ['https://jimmysong.io/', 'https://jimmysong.io/blog/example/', 'https://github.com/rootsongjc/websitebench', 'https://github.com/TIGER-AI-Lab/WebsiteBench']) {
    assert.deepEqual(privateSourceLinks(url), [], url);
  }
});

test('all lifecycle fields and public site sources exclude private repository links', () => {
  function inspect(directory) {
    if (!fs.existsSync(directory)) return;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) inspect(file);
      else if (/\.(?:astro|md|mdx|json|ya?ml|html|xml|txt|[cm]?js|ts|css)$/i.test(file)) {
        assert.deepEqual(privateSourceLinks(fs.readFileSync(file, 'utf8')), [], file);
      }
    }
  }
  for (const directory of ['data', 'src', 'public', 'exports', 'docs']) inspect(directory);
});
