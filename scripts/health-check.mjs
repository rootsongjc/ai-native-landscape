#!/usr/bin/env node
/**
 * health-check.mjs — Scan listed projects and remove the ones whose repo is gone.
 *
 * Usage:
 *   node scripts/health-check.mjs [--dry-run]
 *   node scripts/health-check.mjs --link-tomb-records <pull request URL>
 *
 * Checks each project's GitHub repo via the GitHub API.
 * - If the repo returns 404 or is archived on GitHub → deletes both language files
 *   and adds a record to data/lifecycle/records.json, the Tomb page
 * - If the repo was renamed or transferred → rewrites `repo` to the new location
 * - Outputs a summary of changes
 *
 * Dead projects are removed from the repository, not kept under another status.
 * The script only edits the working tree: the health-check workflow turns the
 * result into a pull request, so a maintainer reviews every removal.
 *
 * A Tomb record cites the change that removes the project, which is the pull
 * request. That does not exist when the record is written, so the record starts
 * with HEALTH_CHECK_RUN_URL as its removal source and today as its removal date.
 * --link-tomb-records replaces both with the pull request and its creation date. A
 * project listed after the pull request was opened keeps the day of the run.
 *
 * With --dry-run, prints what would change without writing files.
 * GITHUB_TOKEN enables authenticated requests (higher rate limit).
 * HEALTH_CHECK_REPORT is a path that receives the changes as a Markdown list.
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const projectsDir = path.join(root, 'data', 'projects');
const tombFile = path.join(root, 'data', 'lifecycle', 'records.json');

const linkArg = process.argv.indexOf('--link-tomb-records');
const linkUrl = linkArg === -1 ? '' : process.argv[linkArg + 1] || '';
const dryRun = process.argv.includes('--dry-run');
const token = process.env.GITHUB_TOKEN || '';
const reportPath = process.env.HEALTH_CHECK_REPORT || '';
const runUrl = process.env.HEALTH_CHECK_RUN_URL || '';

const readJson = (file, fallback) => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf-8')) : fallback);
// Git output, or an empty string when the command fails.
const git = (args) => {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return '';
  }
};
const today = () => new Date().toISOString().slice(0, 10);
// The listing date is the author's calendar day, which can be a day ahead of the UTC
// day of a run, so a removal is never dated before the listing.
const removalDate = (listedDate) => (listedDate && listedDate > today() ? listedDate : today());

function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return null;
  const fm = {};
  for (const line of match[1].split('\n')) {
    const m = line.match(/^(\w+):\s*['"]?(.+?)['"]?\s*$/);
    if (m) fm[m[1]] = m[2];
  }
  return fm;
}

function setRepo(content, ownerRepo) {
  return content.replace(/^repo:\s*\S+/m, `repo: https://github.com/${ownerRepo}`);
}

function repoSlug(fm) {
  return ((fm?.repo || '').match(/github\.com\/([^/]+\/[^/]+)/) || [])[1];
}

// The commit that first added a project file is its listing: the author's date and a
// link to the commit on the GitHub remote. Without that history or remote both stay
// empty, so that nothing is guessed.
function listing(file) {
  const log = git(['log', '--follow', '--format=%H%x09%ad', '--date=short', '--', file]);
  const first = log.trim().split('\n').pop().match(/^([0-9a-f]{40})\t(\d{4}-\d{2}-\d{2})$/);
  const remote = git(['remote', 'get-url', 'origin']).trim().match(/github\.com[/:]([^/]+\/[^/\s]+?)(?:\.git)?\/?$/);
  if (!first || !remote) return { listedDate: null, listedSource: null };
  return { listedDate: first[2], listedSource: `https://github.com/${remote[1]}/commit/${first[1]}` };
}

async function getJson(url) {
  const headers = { 'User-Agent': 'ai-native-landscape-health-check' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.json();
}

// One Tomb record for a removed project, in the shape of scripts/lifecycle.test.mjs.
// The category, name and repository are as listed, and the repository state is what
// the API returned. The owner's avatar ID comes from the repository response, then
// from data/avatars.json, and is left out when neither has it. The catalog has no
// status flag, and a reason, a successor or a note needs a source this script cannot
// read, so those fields are left out too.
async function tombRecord(change, avatars) {
  const owner = change.repo.split('/')[0].toLowerCase();
  let ownerAvatarId = change.ownerId || avatars[owner];
  if (!Number.isSafeInteger(ownerAvatarId)) {
    // A repository that returns 404 has no response to read the owner from.
    try {
      ownerAvatarId = (await getJson(`https://api.github.com/users/${encodeURIComponent(owner)}`)).id;
    } catch {
      ownerAvatarId = null;
    }
  }
  const { listedDate, listedSource } = listing(change.file);
  return {
    unreadableOwner: !(Number.isSafeInteger(ownerAvatarId) && ownerAvatarId > 0),
    record: {
      slug: change.slug,
      ...(Number.isSafeInteger(ownerAvatarId) && ownerAvatarId > 0 ? { ownerAvatarId } : {}),
      catalogSlug: change.slug,
      name: change.name,
      repo: `https://github.com/${change.repo}`,
      category: change.category || null,
      listedDate,
      listedSource,
      outcome: change.checked.state === '404' ? 'gone' : 'archived',
      removedDate: removalDate(listedDate),
      removalSource: runUrl || null,
      checked: change.checked,
      checkedDate: today(),
    },
  };
}

// Adds a Tomb record per removed project and returns a warning for each record that has
// no avatar ID. A record that already exists for the slug, such as an open proposal, is
// completed where it stands: the fields this script can read are replaced and the rest,
// a first flag or a sourced note, is kept.
async function addTombRecords(removed) {
  const avatars = readJson(path.join(root, 'data', 'avatars.json'), {});
  const records = readJson(tombFile, []);
  const warnings = [];
  for (const change of removed) {
    const { record, unreadableOwner } = await tombRecord(change, avatars);
    if (unreadableOwner) warnings.push(`${change.slug}: cannot read the avatar ID of its owner. Its Tomb record has no logo until the ID is added or the exception is documented in scripts/lifecycle.test.mjs.`);
    const index = records.findIndex((entry) => entry.slug === change.slug);
    if (index === -1) records.push(record);
    else records[index] = { ...records[index], proposalReason: undefined, ...record };
  }
  fs.mkdirSync(path.dirname(tombFile), { recursive: true });
  fs.writeFileSync(tombFile, `${JSON.stringify(records, null, 2)}\n`);
  return warnings;
}

// Gives the records written by this run the pull request as their removal source and
// its creation date as their removal date. A project listed after the pull request was
// opened keeps the day of the run, which proposed its removal: the pull request cannot
// have removed a project before it was listed.
async function linkTombRecords(url) {
  const pull = url.match(/^https:\/\/github\.com\/([^/]+)\/([^/]+)\/pull\/(\d+)(?:[/?#].*)?$/);
  if (!pull) throw new Error(url ? `Not a pull request URL: ${url}` : '--link-tomb-records needs the URL of the pull request');
  const { created_at: createdAt, html_url: pullUrl } = await getJson(`https://api.github.com/repos/${pull[1]}/${pull[2]}/pulls/${pull[3]}`);
  const created = createdAt.slice(0, 10);
  const records = readJson(tombFile, []);
  let linked = 0;
  for (const [index, record] of records.entries()) {
    if (record.removalSource && record.removalSource !== runUrl) continue;
    const removedDate = record.listedDate && created < record.listedDate ? record.removedDate || removalDate(record.listedDate) : created;
    records[index] = { ...record, removedDate, removalSource: pullUrl };
    linked += 1;
  }
  if (linked > 0 && !dryRun) fs.writeFileSync(tombFile, `${JSON.stringify(records, null, 2)}\n`);
  console.log(`${dryRun ? 'Would link' : 'Linked'} ${linked} Tomb record${linked === 1 ? '' : 's'} to ${pullUrl}`);
  if (dryRun && linked > 0) console.log('\n[DRY RUN] No files were modified.');
}

// Drops owners that no remaining project uses from data/avatars.json.
function pruneAvatars() {
  const file = path.join(root, 'data', 'avatars.json');
  if (!fs.existsSync(file)) return;
  const owners = new Set(fs.readdirSync(projectsDir)
    .filter((name) => name.endsWith('.en.md'))
    .map((name) => repoSlug(parseFrontmatter(fs.readFileSync(path.join(projectsDir, name), 'utf-8')))?.split('/')[0].toLowerCase()));
  const avatars = JSON.parse(fs.readFileSync(file, 'utf-8'));
  const kept = Object.fromEntries(Object.entries(avatars).filter(([owner]) => owners.has(owner)));
  fs.writeFileSync(file, `${JSON.stringify(kept, null, 2)}\n`);
}

function describe(change) {
  return change.removed
    ? `Removed ${change.name} (\`${change.slug}\`, https://github.com/${change.repo}): ${change.reason}`
    : `Rewrote repo of \`${change.slug}\`: ${change.from} → ${change.to} (${change.reason})`;
}

async function checkRepo(ownerRepo) {
  const headers = { 'User-Agent': 'ai-native-landscape-health-check' };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch(`https://api.github.com/repos/${ownerRepo}`, { headers });
    if (res.status === 404) return { available: false, reason: 'not_found' };
    if (res.status === 403) return { available: false, reason: 'rate_limited' };
    if (!res.ok) return { available: true, reason: `http_${res.status}` };

    const data = await res.json();
    // fetch follows GitHub's redirect for renamed or transferred repositories,
    // so full_name is where the repository lives now.
    return { available: true, reason: 'ok', archived: Boolean(data.archived), fullName: data.full_name, ownerId: data.owner?.id };
  } catch (err) {
    return { available: false, reason: `error: ${err.message}` };
  }
}

async function main() {
  const files = fs.readdirSync(projectsDir).filter(f => f.endsWith('.en.md'));
  console.log(`Scanning ${files.length} projects...`);

  const results = { ok: 0, removed: 0, renamed: 0, skipped: 0, rate_limited: 0, errors: [] };
  const changes = [];
  const listed = new Map();
  for (const file of files) {
    const slug = repoSlug(parseFrontmatter(fs.readFileSync(path.join(projectsDir, file), 'utf-8')));
    if (slug) listed.set(slug.toLowerCase(), file.replace('.en.md', ''));
  }

  for (const enFile of files) {
    const slug = enFile.replace('.en.md', '');
    const zhFile = `${slug}.zh.md`;
    const enPath = path.join(projectsDir, enFile);
    const zhPath = path.join(projectsDir, zhFile);

    const enContent = fs.readFileSync(enPath, 'utf-8');
    const fm = parseFrontmatter(enContent);
    if (!fm) { results.skipped++; continue; }

    // Extract owner/repo from repo URL
    const ownerRepo = repoSlug(fm);
    if (!ownerRepo) { results.skipped++; continue; }

    const check = await checkRepo(ownerRepo);

    if (check.reason === 'rate_limited') {
      results.rate_limited++;
      results.errors.push(`${slug}: rate limited`);
      continue;
    }

    const updates = [];
    const gone = check.reason === 'not_found' ? 'repo returns 404' : check.archived ? 'archived on GitHub' : '';
    if (gone) {
      // A rename that only changes the case is not a redirect.
      const redirected = Boolean(check.fullName && check.fullName.toLowerCase() !== ownerRepo.toLowerCase());
      changes.push({
        slug, name: fm.name || slug, repo: ownerRepo, removed: true, reason: gone,
        file: `data/projects/${enFile}`, category: fm.category, ownerId: check.ownerId,
        checked: check.reason === 'not_found' ? { state: '404' }
          : { state: 'archived', fullName: check.fullName, redirected },
      });
      results.removed++;
    } else {
      const movedTo = check.fullName && check.fullName.toLowerCase() !== ownerRepo.toLowerCase()
        ? check.fullName : null;
      const duplicate = movedTo && listed.get(movedTo.toLowerCase());
      if (duplicate) {
        results.errors.push(`${slug}: ${ownerRepo} now redirects to ${movedTo}, already listed as ${duplicate}`);
      } else if (movedTo) {
        changes.push({ slug, from: ownerRepo, to: movedTo, reason: 'renamed or transferred' });
        results.renamed++;
        listed.set(movedTo.toLowerCase(), slug);
        updates.push((content) => setRepo(content, movedTo));
      }
      if (updates.length === 0 && !duplicate) results.ok++;
    }

    if (!dryRun) {
      for (const file of gone ? [enPath, zhPath] : []) fs.rmSync(file, { force: true });
      for (const file of updates.length > 0 ? [enPath, zhPath] : []) {
        if (!fs.existsSync(file)) continue;
        const content = fs.readFileSync(file, 'utf-8');
        fs.writeFileSync(file, updates.reduce((next, update) => update(next), content));
      }
    }

    // Small delay to avoid rate limits
    if (!token) await new Promise(r => setTimeout(r, 1200));
  }

  if (!dryRun && results.removed > 0) {
    // Before pruneAvatars(), which drops the avatar entries of the removed owners.
    results.errors.push(...await addTombRecords(changes.filter(change => change.removed)));
    pruneAvatars();
    const removed = new Set(changes.filter(change => change.removed).map(change => change.slug));
    const governancePath = path.join(root, 'data', 'governance.json');
    if (fs.existsSync(governancePath)) {
      const governance = JSON.parse(fs.readFileSync(governancePath, 'utf8'));
      const projects = Object.fromEntries(Object.entries(governance.projects).filter(([slug]) => !removed.has(slug)));
      if (Object.keys(projects).length !== Object.keys(governance.projects).length) {
        fs.writeFileSync(governancePath, `${JSON.stringify({ ...governance, projects }, null, 2)}\n`);
      }
    }
    const ecosystemPath = path.join(root, 'data', 'ecosystem.json');
    if (fs.existsSync(ecosystemPath)) {
      const ecosystem = JSON.parse(fs.readFileSync(ecosystemPath, 'utf-8'));
      ecosystem.projects = Object.fromEntries(Object.entries(ecosystem.projects).filter(([id]) => !removed.has(id)));
      ecosystem.relationships = ecosystem.relationships.filter(edge => !removed.has(edge.source) && !removed.has(edge.target));
      fs.writeFileSync(ecosystemPath, `${JSON.stringify(ecosystem, null, 2)}\n`);
    }
  }

  console.log('\n--- Health Check Summary ---');
  console.log(`OK: ${results.ok}`);
  console.log(`Removed (404 or archived): ${results.removed}`);
  console.log(`Tomb records ${dryRun ? 'to add' : 'added'}: ${results.removed}`);
  console.log(`Renamed or transferred: ${results.renamed}`);
  console.log(`Skipped (no GitHub repo): ${results.skipped}`);
  console.log(`Rate limited: ${results.rate_limited}`);
  console.log(`Errors: ${results.errors.length}`);
  for (const error of results.errors) console.log(`${process.env.GITHUB_ACTIONS ? '::warning::' : '  '}${error}`);

  if (changes.length > 0) {
    console.log('\nChanges:');
    for (const c of changes) console.log(`  ${describe(c)}`);
    if (reportPath) fs.writeFileSync(reportPath, changes.map((c) => `- ${describe(c)}`).join('\n') + '\n');
  }

  if (dryRun && changes.length > 0) {
    console.log('\n[DRY RUN] No files were modified.');
  }

  // Exit with error if there were changes (so CI can create a PR)
  process.exit(changes.length > 0 ? 1 : 0);
}

// The flag alone is an error. Falling back to the scan would remove projects when the
// URL of a link step is missing.
(linkArg !== -1 ? linkTombRecords(linkUrl) : main()).catch(err => { console.error(err); process.exit(2); });
