import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { governanceBadges, governanceFilterIndex, matchesGovernance } from '../src/lib/governance.mjs';
import { readHomeFilters, writeHomeFilters, onMapProjectFilter, setMapProjectFilter } from '../src/lib/home-filters.mjs';
import { governanceSourceChecks } from './governance-maintenance.mjs';
import { loadProjectDocuments } from './lib.mjs';
import { validateGovernance } from './validate-governance.mjs';

const seed = JSON.parse(readFileSync(new URL('../data/governance.json', import.meta.url), 'utf8'));
const evidence = { url: 'https://example.org/projects', verifiedOn: '2026-12-31', marker: 'Project is hosted' };
const known = { en: 'Foundation', zh: '基金会' };
function registry() {
  return {
    organizations: {
      'linux-foundation': { name: known, url: evidence.url },
      child: { name: known, url: evidence.url, parent: 'linux-foundation' },
      grandchild: { name: known, url: evidence.url, parent: 'child' },
      standalone: { name: known, url: evidence.url, independent: true },
    },
    projects: {
      direct: { affiliations: [{ organization: 'linux-foundation', type: 'hosted', evidence, donation: evidence }] },
      indirect: { affiliations: [{ organization: 'grandchild', type: 'hosted', stage: 'sandbox', evidence }] },
      own: { affiliations: [{ organization: 'standalone', type: 'hosted', evidence }] },
      supported: { affiliations: [{ organization: 'standalone', type: 'support', evidence }] },
      fiscal: { affiliations: [{ organization: 'standalone', type: 'fiscal', evidence }] },
      announced: { affiliations: [{ organization: 'grandchild', type: 'announced', evidence }] },
      technical: { technical: { type: 'maintainer-led', summary: known, evidence } },
    },
  };
}

test('checked-in governance records describe existing catalog slugs with bilingual evidence', () => {
  const slugs = new Set(loadProjectDocuments().map(project => project.slug));
  assert.deepEqual(validateGovernance(seed, slugs), []);
  const index = governanceFilterIndex(seed);
  for (const [slug, foundation] of [['modelcontextprotocol', 'aaif'], ['ray', 'pytorch-foundation'], ['kuberay', 'cncf'], ['agentskills', 'aaif']]) {
    assert(matchesGovernance(index, slug, { foundation }), slug);
  }
  for (const [slug, foundation] of [['mcp', 'aaif'], ['ray', 'cncf'], ['kuberay', 'pytorch-foundation'], ['anthropic-skills', 'aaif']]) {
    assert(!matchesGovernance(index, slug, { foundation }), slug);
  }
  assert.match(governanceBadges(seed, 'pandas', 'zh')[0].text, /财政托管/);
  assert.equal(governanceBadges(seed, 'modelcontextprotocol', 'en').at(-1).type, 'technical');
});

test('affiliation, donation and decision-making filters have distinct semantics', () => {
  const data = registry();
  const index = governanceFilterIndex(data);
  const match = (slug, state) => matchesGovernance(index, slug, state);
  assert(match('direct', { foundation: 'linux-foundation' }));
  assert(!match('indirect', { foundation: 'linux-foundation' }));
  assert(match('indirect', { foundation: 'linux-foundation', includeLinuxFamily: true }));
  assert(match('indirect', { foundation: 'grandchild' }));
  assert(match('direct', { foundation: 'donated' }));
  assert(!match('indirect', { foundation: 'donated' }));
  assert(match('own', { foundation: 'independent' }));
  assert(!match('supported', { foundation: 'independent' }));
  assert(match('supported', { foundation: 'support' }));
  assert(match('fiscal', { foundation: 'fiscal' }));
  assert(!match('fiscal', { foundation: 'hosted' }));
  assert(match('announced', { foundation: 'announced' }));
  assert(!match('announced', { foundation: 'linux-foundation', includeLinuxFamily: true }));
  assert(!match('announced', { foundation: 'grandchild' }));
  assert(!match('announced', { foundation: 'unverified' }));
  assert(match('technical', { foundation: 'unverified', technical: 'maintainer-led' }));
  assert(!match('technical', { foundation: 'standalone', technical: 'maintainer-led' }));
  assert(match('own', { foundation: 'independent', technical: 'unverified' }));
  assert(match('constructor', { foundation: 'unverified', technical: 'unverified' }));
});

test('slug removal, reserved IDs, bad evidence and hierarchy errors fail validation', () => {
  const data = registry();
  const slugs = new Set(Object.keys(data.projects));
  assert.deepEqual(validateGovernance(data, slugs), []);
  slugs.delete('own');
  const fiscal = data.projects.fiscal.affiliations[0];
  fiscal.evidence = { url: 'http://example.org', verifiedOn: '2026-02-30' };
  fiscal.donation = evidence;
  data.projects.indirect.affiliations.push(data.projects.indirect.affiliations[0]);
  data.organizations.child.parent = 'grandchild';
  data.organizations.unverified = data.organizations.standalone;
  const errors = validateGovernance(data, slugs).join('\n');
  for (const error of [/own.*not a catalog project/, /official HTTPS/, /verification date/, /documented donation/, /duplicate organization/, /cyclic.*hierarchy/, /unverified.*reserved ID/]) {
    assert.match(errors, error);
  }
});

test('shared URL state restores exact filters, rejects stale values and preserves the view', () => {
  const choices = { foundations: new Set(['linux-foundation', 'aaif']), technicalTypes: new Set(['committee']), categories: new Set(['inference-serving']) };
  const params = new URLSearchParams('display=list&view=heatmap&foundation=linux-foundation&foundationScope=family&category=inference-serving&governance=committee');
  assert.deepEqual(readHomeFilters(params, choices), {
    foundation: 'linux-foundation', technical: 'committee', includeLinuxFamily: true, category: 'inference-serving',
  });
  writeHomeFilters(params, { foundation: 'aaif', technical: '', includeLinuxFamily: true, category: '' });
  assert.equal(params.toString(), 'display=list&view=heatmap&foundation=aaif');
  assert.deepEqual(readHomeFilters(new URLSearchParams('foundation=gone&foundationScope=family&category=old&governance=wrong'), choices), {
    foundation: '', technical: '', includeLinuxFamily: false, category: '',
  });
});

test('map controller gets the current filter in either initialization order', () => {
  const root = new EventTarget();
  const observed = [];
  setMapProjectFilter(root, new Set(['one']));
  onMapProjectFilter(root, slugs => observed.push(slugs));
  setMapProjectFilter(root, new Set());
  setMapProjectFilter(root, null);
  assert.deepEqual(observed, [new Set(['one']), new Set(), null]);
});

test('source checks deduplicate fetches and flag changed claims without rewriting data', async () => {
  const item = (url, marker) => ({ url, ...(marker && { marker }) });
  const moved = item('https://example.org/gone');
  const data = { projects: {
    one: { affiliations: [{ evidence, donation: item(evidence.url, 'donated') }] },
    two: { technical: { evidence: item('https://example.org/rate-limit') } },
    three: { affiliations: [{ evidence: moved }] },
  } };
  const before = structuredClone(data);
  const urls = [];
  const results = await governanceSourceChecks(data, async url => {
    urls.push(url);
    if (url === evidence.url) return { status: 200, body: '<p>Project is <em>hosted</em></p><script>donated</script>' };
    return { status: url === moved.url ? 410 : 429 };
  });
  assert.equal(new Set(urls).size, urls.length);
  assert.deepEqual(results.map(row => row.status), ['matched', 'review-marker', 'transient', 'gone']);
  assert.deepEqual(data, before);
});
