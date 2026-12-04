import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadProjectDocuments } from './lib.mjs';
import { validateEcosystem, relationshipsFor, neighborhood, ecosystemCopy, RELATION_TYPES } from '../src/lib/ecosystem.mjs';
const data = JSON.parse(fs.readFileSync(new URL('../data/ecosystem.json', import.meta.url)));
const projects = loadProjectDocuments();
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
]) test(`reject ${name}`, () => { const copy = structuredClone(data); mutate(copy); assert.match(validateEcosystem(copy,projects).join('\n'),expected); });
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
  const collapsed=neighborhood(data,'hami'), expanded=neighborhood(data,'hami',true);
  assert.equal(collapsed.neighbors.length,6); assert.ok(collapsed.hidden>0);
  assert.equal(expanded.hidden,0); assert.equal(expanded.edges.length,relationshipsFor(data,'hami').length);
});
test('uncurated projects have an honest localized empty state', () => {
  assert.deepEqual(neighborhood(data,'unknown').neighbors,[]);
  assert.match(ecosystemCopy('en').empty,/not been curated/);
  assert.match(ecosystemCopy('zh').empty,/尚未整理/);
  for (const type of Object.values(RELATION_TYPES)) assert.ok(type.en && type.zh);
});
