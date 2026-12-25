import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadProjectDocuments } from './lib.mjs';
import { validateEcosystem, relationshipsFor, neighborhood, ecosystemCopy, RELATION_TYPES, summaryParts } from '../src/lib/ecosystem.mjs';
const data = JSON.parse(fs.readFileSync(new URL('../data/ecosystem.json', import.meta.url)));
const projects = loadProjectDocuments();
// Behavioral fixtures must survive legitimate removals from the live catalog.
const fixtureProjects = ['hub', ...Array.from({length: 8}, (_, i) => `neighbor-${i}`)].map(slug => ({slug}));
const bilingual = {en: 'Test scope', zh: '测试范围'};
const fixture = {
  version: 1,
  capabilities: {engine: bilingual},
  projects: Object.fromEntries(fixtureProjects.map(({slug}) => [slug, ['engine']])),
  relationships: fixtureProjects.slice(1).map(({slug}, i) => ({
    id: `edge-${i}`, source: 'hub', target: slug,
    type: i === 1 ? 'co-use' : 'integration', direction: i === 1 ? 'undirected' : 'directed',
    purpose: bilingual, conditions: bilingual,
    evidence: [{url: 'https://example.org/integration', summary: bilingual, verifiedOn: '2020-01-01'}],
  })),
};
test('behavior fixture is valid', () => assert.deepEqual(validateEcosystem(fixture, fixtureProjects), []));
test('pilot references real catalog IDs and complete bilingual evidence', () => assert.deepEqual(validateEcosystem(data, projects), []));
for (const [name, mutate, expected] of [
  ['dangling ID', d => d.relationships[0].target = 'missing-project', /dangling/],
  ['self-loop', d => d.relationships[0].target = d.relationships[0].source, /self-loop/],
  ['duplicate edge', d => d.relationships.push({...d.relationships[0], id:'another-id'}), /duplicate edge/],
  ['reverse symmetric duplicate', d => { const e = d.relationships.find(e => e.direction === 'undirected'); d.relationships.push({...e,id:'reverse',source:e.target,target:e.source}); }, /duplicate edge/],
  ['missing source', d => d.relationships[0].evidence = [], /missing evidence/],
  ['unsafe URL', d => d.relationships[0].evidence[0].url = 'javascript:alert(1)', /source URL/],
  ['invalid direction', d => d.relationships[0].direction = 'undirected', /direction/],
  ['invalid type', d => d.relationships[0].type = 'similar', /type/],
  ['invalid date', d => d.relationships[0].evidence[0].verifiedOn = '2026-02-30', /date/],
  ['missing translation', d => delete d.relationships[0].purpose.zh, /bilingual/],
  ['unresolved placeholder', d => d.relationships[0].purpose.en = 'Use {T}', /placeholder/],
]) test(`reject ${name}`, () => { const copy = structuredClone(fixture); mutate(copy); assert.match(validateEcosystem(copy,fixtureProjects).join('\n'),expected); });
test('every edge appears at both endpoints with correct direction', () => {
  for(const e of data.relationships) {
    const from = relationshipsFor(data,e.source).find(r=>r.id===e.id);
    const to = relationshipsFor(data,e.target).find(r=>r.id===e.id);
    assert.equal(from.neighbor,e.target); assert.equal(to.neighbor,e.source);
    assert.equal(from.orientation,e.direction==='directed'?'outgoing':'symmetric');
    assert.equal(to.orientation,e.direction==='directed'?'incoming':'symmetric');
  }
});
test('default six unique neighbors expand to all without losing edges', () => {
  const collapsed=neighborhood(fixture,'hub'), expanded=neighborhood(fixture,'hub',true);
  assert.equal(collapsed.neighbors.length,6); assert.ok(collapsed.hidden>0);
  assert.equal(expanded.hidden,0); assert.equal(expanded.edges.length,relationshipsFor(fixture,'hub').length);
});
test('uncurated projects have an honest localized empty state', () => {
  assert.deepEqual(neighborhood(data,'unknown').neighbors,[]);
  assert.match(ecosystemCopy('en').empty,/not been curated/);
  assert.match(ecosystemCopy('zh').empty,/尚未整理/);
  for (const type of Object.values(RELATION_TYPES)) assert.ok(type.en && type.zh);
});
const install = 'https://github.com/pingdotgg/t3code/blob/67aa03c29e2a9dd81dfa6cee9988432a1e8259ac/docs/user/install.md#L91';
const revision = 'https://github.com/pingdotgg/t3code/blob/67aa03c29e2a9dd81dfa6cee9988432a1e8259ac';
const to = (text, path) => ({ text, href: `${revision}/${path}` });
test('a summary is split into the code, bold text and links that its quote carries', () => {
  const quote = '官方文档 docs/user/install.md 的提供方表格指导用户安装 Pi 并使用 `/login` 完成身份验证。原文：“Install [Pi](./providers-pi.md) (Node.js 22.19+) and run `pi` → `/login`.”';
  assert.deepEqual(summaryParts(quote, install), [
    '官方文档 docs/user/install.md 的提供方表格指导用户安装 Pi 并使用 ', {text:'/login', code:true}, ' 完成身份验证。原文：“Install ', to('Pi', 'docs/user/providers-pi.md'),
    ' (Node.js 22.19+) and run ', {text:'pi', code:true}, ' → ', {text:'/login', code:true}, '.”',
  ]);
  assert.deepEqual(summaryParts('“**Set up** on the Welcome page installs [Claude Code](https://claude.com/product/claude-code) and signs in”', install), [
    '“', {text:'Set up', strong:true}, ' on the Welcome page installs ', {text:'Claude Code', href:'https://claude.com/product/claude-code'}, ' and signs in”',
  ]);
  assert.deepEqual(summaryParts('The package manifest pyproject.toml states: “gpuhunt==0.1.38”', install), ['The package manifest pyproject.toml states: “gpuhunt==0.1.38”']);
});
test('a relative link is resolved against the cited file, and a link is text when its target would be a guess', () => {
  assert.deepEqual(summaryParts('“[Codex](../user/providers-codex.md#cli)”', install), ['“', to('Codex', 'docs/user/providers-codex.md#cli'), '”']);
  // Root-relative on a documentation site, and a page that is not a file of a repository: the base is unknown.
  assert.deepEqual(summaryParts('“[OpenCode](/clients/opencode)”', install), ['“OpenCode”']);
  assert.deepEqual(summaryParts('“[guide](./guide)”', 'https://docs.example.com/a'), ['“guide”']);
  assert.deepEqual(summaryParts('“[mail](mailto:team@example.com) [script](javascript:void%200) [empty]()”', install), ['“mail script empty”']);
});
test('markers inside one another are read, and a marker that is not closed stays as written', () => {
  assert.deepEqual(summaryParts('“**Run `pi` now**”', install), ['“', {text:'Run ', strong:true}, {text:'pi', code:true}, {text:' now', strong:true}, '”']);
  assert.deepEqual(summaryParts('“- **[Gemini CLI](https://github.com/google-gemini/gemini-cli)**”', install), ['“- ', {text:'Gemini CLI', href:'https://github.com/google-gemini/gemini-cli'}, '”']);
  assert.deepEqual(summaryParts('“needs [`sandbox`](../../clients/integrations)”', install), ['“needs ', to('sandbox', 'clients/integrations'), '”']);
  assert.deepEqual(summaryParts('“| `claude-code` | Claude Code | `”', install), ['“| ', {text:'claude-code', code:true}, ' | Claude Code | `”']);
  assert.deepEqual(summaryParts('“Trainer:** Runs `verl` and vLLM”', install), ['“Trainer:** Runs ', {text:'verl', code:true}, ' and vLLM”']);
});
