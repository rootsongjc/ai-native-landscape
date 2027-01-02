import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createRequester } from './github-client.mjs';
import { classifyPage } from './ecosystem-maintenance.mjs';

const plain = value => value.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<\/?(?:p|div|li|h[1-6]|tr|td|th|br|hr|section|article|ul|ol|table)\b[^>]*>|&nbsp;|&#160;/gi, ' ')
  .replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

// Report only. A changed excerpt or a fetch failure is not proof of a change in governance.
export async function governanceSourceChecks(data, get) {
  const sources = new Map();
  for (const [slug, project] of Object.entries(data.projects)) {
    const evidence = (project.affiliations || []).flatMap(record => [record.evidence, record.donation].filter(Boolean));
    if (project.technical) evidence.push(project.technical.evidence);
    for (const { url, marker } of evidence) {
      const rows = sources.get(url) || [];
      rows.push({ slug, url, marker });
      sources.set(url, rows);
    }
  }
  const queue = [...sources];
  const results = new Array(queue.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(queue.length, 4) }, async () => {
    while (i < queue.length) {
      const index = i++;
      const [url, rows] = queue[index];
      let response;
      try { response = await get(url); } catch { response = { status: 0 }; }
      const status = classifyPage(response.status);
      const body = status === 'ok' ? plain(response.body || '') : '';
      results[index] = rows.map(({ slug, marker }) => ({
        slug, url, status: status !== 'ok' ? status : !marker ? 'reachable' : body.includes(plain(marker)) ? 'matched' : 'review-marker',
      }));
    }
  }));
  return results.flat();
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const data = JSON.parse(readFileSync(new URL('../data/governance.json', import.meta.url), 'utf8'));
  const requester = createRequester({ timeoutMs: 10000, attempts: 2 });
  const results = await governanceSourceChecks(data, url => requester.request(url, {
    headers: { 'User-Agent': 'ai-native-landscape', Accept: 'text/html,application/json' },
  }));
  const flagged = results.filter(row => !['matched', 'reachable'].includes(row.status));
  console.log(`Checked ${results.length} governance claims; ${flagged.length} to review or retry. No data changed.`);
  for (const { slug, status, url } of flagged) console.log(`${status}\t${slug}\t${url}`);
}
