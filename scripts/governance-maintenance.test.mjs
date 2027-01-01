import test from 'node:test';
import assert from 'node:assert/strict';
import { governanceSourceChecks } from './governance-maintenance.mjs';

test('governance checks preserve inline punctuation and separate block text', async () => {
  const url = 'https://example.org/governance';
  const data = { projects: { pytorch: { technical: { evidence: { url, marker: 'PyTorch, a project' } } } } };
  for (const body of ['<p>PyTorch, a project</p>', '<p><a href="/">PyTorch</a>,<br>a project</p>']) {
    const [result] = await governanceSourceChecks(data, async () => ({ status: 200, body }));
    assert.equal(result.status, 'matched');
  }
});
