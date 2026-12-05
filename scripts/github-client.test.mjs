import assert from 'node:assert/strict';
import test from 'node:test';
import { RateLimitStopped, createGitHubClient, createRequester, graphql, mapPool, resolveToken, retryAfterMs } from './github-client.mjs';

// No test reaches the network: the transport is a function that answers from a script.
const API = 'https://api.test';
const json = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
const timeout = () => new DOMException('The operation was aborted due to timeout', 'TimeoutError');
const script = (...answers) => {
  const calls = [];
  let index = 0;
  return {
    calls,
    transport: async (url, init) => {
      calls.push({ url: new URL(url), init });
      const answer = answers[Math.min(index++, answers.length - 1)];
      if (answer instanceof Error) throw answer;
      // A Response body can be read once, as on the wire: each attempt gets its own copy.
      return typeof answer === 'function' ? answer() : answer.clone();
    },
  };
};
const instant = { wait: async () => {} };

test('a timeout, a connection error, 403, 429 and a 5xx are retried and then reported, not thrown', async () => {
  for (const failure of [timeout(), new TypeError('fetch failed'), json(403, { message: 'forbidden' }), json(429, { message: 'slow down' }), json(503, {})]) {
    const fake = script(failure, failure, failure);
    const response = await createRequester({ transport: fake.transport, attempts: 3, ...instant }).request(`${API}/x`);
    assert.equal(response.status, failure instanceof Response ? failure.status : 0, 'the last status is returned for the caller to classify');
    assert.equal(fake.calls.length, 3, 'the number of attempts is bounded');
  }
});

test('a retry that succeeds returns the answer and honours retry-after', async () => {
  const waits = [];
  const retried = script(json(503, {}, { 'retry-after': '7' }), json(200, { ok: true }));
  const response = await createRequester({ transport: retried.transport, wait: async ms => waits.push(ms) }).request(`${API}/repos/acme/tool/contents/README.md`);
  assert.equal(response.status, 200);
  assert.deepEqual(JSON.parse(response.body), { ok: true });
  assert.equal(retried.calls.length, 2);
  assert.deepEqual(waits, [7000], 'the server advice replaces the backoff');
  waits.length = 0;
  await createRequester({ transport: script(json(503, {}), json(503, {}), json(200, {})).transport, wait: async ms => waits.push(ms), backoffMs: 10 }).request(`${API}/x`);
  assert.deepEqual(waits, [10, 20], 'without advice the backoff grows by attempt');
  // An advice that would park the run for long is capped.
  waits.length = 0;
  await createRequester({ transport: script(json(429, {}, { 'retry-after': '3600' }), json(200, {})).transport, wait: async ms => waits.push(ms), maxWaitMs: 60000 }).request(`${API}/x`);
  assert.deepEqual(waits, [60000]);
  assert.equal(retryAfterMs(json(429, {}, { 'retry-after': '2' })), 2000);
  assert.equal(retryAfterMs(json(429, {}, { 'retry-after': 'Thu, 01 Jan 2026 00:00:20 GMT' }), Date.parse('2026-01-01T00:00:00Z')), 20000);
  assert.equal(retryAfterMs(json(429, {})), null);
});

test('a body that fails to read is a failed request, retried and then transient', async () => {
  // The headers arrived, then the connection dropped: not an empty 200 answer.
  const broken = () => ({ status: 200, headers: new Headers(), text: async () => { throw new TypeError('terminated'); } });
  const fake = script(broken, broken, broken);
  const response = await createRequester({ transport: fake.transport, ...instant }).request(`${API}/repos/acme/tool/contents/README.md`);
  assert.equal(response.status, 0, 'read as status 0, which the caller classifies as transient');
  assert.equal(fake.calls.length, 3);
  const once = script(broken, json(200, { ok: true }));
  assert.equal(JSON.parse((await createRequester({ transport: once.transport, ...instant }).request(`${API}/x`)).body).ok, true);
  assert.equal((await createRequester({ transport: script(new Response(null, { status: 204 })).transport, ...instant }).request(`${API}/x`)).body, '', 'an empty body of a 204 is a valid answer');
});

test('a request marked retry: false is attempted once, for a creation that must not be replayed', async () => {
  const fake = script(json(502, {}), json(201, { number: 7 }));
  const client = createGitHubClient({ token: 'secret', apiBase: API, transport: fake.transport, ...instant });
  const created = await client.request('/repos/acme/landscape/issues', { method: 'POST', body: { title: 't' }, retry: false });
  assert.equal(created.status, 502, 'the failure is returned, not hidden behind a second POST that may duplicate the issue');
  assert.equal(fake.calls.length, 1);
  const idempotent = createGitHubClient({ token: 'secret', apiBase: API, transport: script(json(502, {}), json(200, {})).transport, ...instant });
  assert.equal((await idempotent.request('/repos/acme/landscape/issues/7', { method: 'PATCH', body: { body: 'b' } })).status, 200, 'an update that fails once keeps its retries');
  assert.equal(idempotent.requests, 2);
});

test('every request carries a timeout', async () => {
  const fake = script(json(200, {}));
  await createRequester({ transport: fake.transport, timeoutMs: 1234 }).request(`${API}/x`);
  assert.ok(fake.calls[0].init.signal instanceof AbortSignal);
  assert.equal(fake.calls[0].init.signal.aborted, false);
});

test('a rate-limit answer stops the client at once, before any retry', async () => {
  for (const status of [403, 429]) {
    const fake = script(json(status, { message: 'API rate limit exceeded' }, { 'x-ratelimit-limit': '1000', 'x-ratelimit-remaining': '0' }));
    const client = createGitHubClient({ token: 'secret', apiBase: API, transport: fake.transport, ...instant });
    await assert.rejects(client.request('/repos/acme/tool'), error => error instanceof RateLimitStopped && /after 1 request/.test(error.message));
    assert.equal(fake.calls.length, 1, 'a limited answer is not retried');
    assert.equal(client.remaining('core'), 0);
  }
});

test('the headers are the ones GitHub sends, and a stopped run says when the limit resets', async () => {
  // Read from a live answer: x-ratelimit-limit, x-ratelimit-remaining, x-ratelimit-reset, x-ratelimit-resource.
  const limited = createGitHubClient({ token: 'secret', apiBase: API, transport: script(json(403, { message: 'API rate limit exceeded' }, {
    'x-ratelimit-limit': '1000', 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1796434780', 'x-ratelimit-used': '1000', 'x-ratelimit-resource': 'core',
  })).transport, ...instant });
  await assert.rejects(limited.request('/repos/acme/tool'), error => error instanceof RateLimitStopped && /rate limit reached after 1 request\(s\)\. It resets at 2026-12-05 0\d:\d\d UTC\./.test(error.message));
  const low = createGitHubClient({ token: 'secret', apiBase: API, reserve: 20, transport: script(() => json(200, {}, {
    'x-ratelimit-limit': '1000', 'x-ratelimit-remaining': '15', 'x-ratelimit-reset': '1796434780',
  })).transport, ...instant });
  await low.request('/repos/acme/tool/contents/a');
  await assert.rejects(low.request('/repos/acme/tool/contents/b'), /rate limit low: 15 of 1000 requests left, stopping to keep a reserve of 20\. It resets at 2026-12-05 0\d:\d\d UTC\./);
  // REST and GraphQL have separate limits: a low budget of one does not stop the other.
  const split = createGitHubClient({ token: 'secret', apiBase: API, transport: script(
    json(200, {}, { 'x-ratelimit-limit': '5000', 'x-ratelimit-remaining': '3', 'x-ratelimit-resource': 'graphql' }),
    json(200, {}, { 'x-ratelimit-limit': '1000', 'x-ratelimit-remaining': '900', 'x-ratelimit-resource': 'core' }),
    json(200, {}, { 'x-ratelimit-limit': '1000', 'x-ratelimit-remaining': '4', 'x-ratelimit-resource': 'core' }),
  ).transport, ...instant });
  await split.request('/graphql', { method: 'POST', body: { query: '{ viewer { login } }' } });
  assert.equal(split.remaining('graphql'), 3);
  assert.equal((await split.request('/repos/acme/tool')).status, 200, 'a REST request is not stopped by the GraphQL budget');
  assert.equal(split.remaining('core'), 900);
  await split.request('/repos/acme/tool');
  assert.equal(split.remaining('core'), 4);
  await assert.rejects(split.request('/repos/acme/tool'), /rate limit low: 4 of 1000/);
  await assert.rejects(split.request('/graphql', { method: 'POST', body: { query: '{ viewer { login } }' } }), /rate limit low: 3 of 5000/, 'and the GraphQL budget is the one that stops a GraphQL request');
  // The reverse case: the REST budget is low while the GraphQL one is healthy.
  const reverse = createGitHubClient({ token: 'secret', apiBase: API, transport: script(
    json(200, {}, { 'x-ratelimit-limit': '1000', 'x-ratelimit-remaining': '12', 'x-ratelimit-resource': 'core' }),
    json(200, {}, { 'x-ratelimit-limit': '5000', 'x-ratelimit-remaining': '4000', 'x-ratelimit-resource': 'graphql' }),
  ).transport, ...instant });
  await reverse.request('/repos/acme/tool/contents/a');
  assert.equal(reverse.remaining('core'), 12);
  await assert.rejects(reverse.request('/repos/acme/tool/contents/b'), /rate limit low: 12 of 1000/);
  assert.equal((await reverse.request('/graphql', { method: 'POST', body: { query: '{ viewer { login } }' } })).status, 200, 'a GraphQL request is not stopped by the REST budget');
  assert.equal(reverse.remaining('graphql'), 4000);
  // A secondary limit keeps a remaining budget and advises a wait: it is retried, not treated as the end.
  const waits = [];
  const secondary = createGitHubClient({ token: 'secret', apiBase: API, transport: script(json(403, {}, { 'retry-after': '3', 'x-ratelimit-remaining': '900' }), json(200, {})).transport, wait: async ms => waits.push(ms) });
  assert.equal((await secondary.request('/repos/acme/tool')).status, 200);
  assert.deepEqual(waits, [3000]);
});

test('the run stops while a reserve is left, and the reserve is spent only on request', async () => {
  let remaining = 22;
  const fake = script(() => json(200, {}, { 'x-ratelimit-limit': '1000', 'x-ratelimit-remaining': String(--remaining) }));
  const client = createGitHubClient({ token: 'secret', apiBase: API, reserve: 20, transport: fake.transport, ...instant });
  assert.equal((await client.request('/repos/acme/tool/contents/a')).status, 200);
  assert.equal((await client.request('/repos/acme/tool/contents/b')).status, 200);
  await assert.rejects(client.request('/repos/acme/tool/contents/c'), error => error instanceof RateLimitStopped && /keep a reserve of 20/.test(error.message));
  assert.equal(fake.calls.length, 2, 'the third request was never sent');
  assert.equal((await client.request('/repos/acme/landscape/issues', { keepReserve: false, method: 'POST' })).status, 200, 'writing the report may use the reserve');
  assert.equal(client.requests, 3);
});

test('one token goes to the API and nowhere else', async () => {
  const fake = script(json(200, {}));
  const client = createGitHubClient({ token: 'secret', apiBase: API, transport: fake.transport, ...instant });
  await client.request('/repos/acme/tool/contents/docs/a%20b.md', { query: { ref: 'c0ffee' }, accept: 'application/vnd.github.raw' });
  const [{ url, init }] = fake.calls;
  assert.equal(url.href, `${API}/repos/acme/tool/contents/docs/a%20b.md?ref=c0ffee`);
  assert.equal(init.headers.Authorization, 'Bearer secret');
  assert.equal(init.headers.Accept, 'application/vnd.github.raw');
  assert.equal(init.body, undefined, 'a GET has no body');
  const body = { query: '{ viewer { login } }' };
  await client.request('/graphql', { method: 'POST', body });
  assert.equal(fake.calls[1].init.body, JSON.stringify(body));
  // An address that an API response names must still be the API itself.
  await assert.rejects(client.request('https://elsewhere.example/repos/acme/tool'), /Refusing to send the GitHub token/);
  const anonymous = createGitHubClient({ apiBase: API, transport: fake.transport, ...instant });
  await anonymous.request('/rate_limit');
  assert.equal(fake.calls[2].init.headers.Authorization, undefined);
});

test('GraphQL reports a rate limit as an error although it answers 200', async () => {
  const limited = createGitHubClient({ token: 'secret', apiBase: API, transport: script(json(200, { errors: [{ type: 'RATE_LIMITED', message: 'wait' }] })).transport, ...instant });
  await assert.rejects(graphql(limited, '{ viewer { login } }'), error => error instanceof RateLimitStopped && /GraphQL/.test(error.message));
  const working = createGitHubClient({ token: 'secret', apiBase: API, transport: script(json(200, { data: { viewer: { login: 'acme' } }, errors: [{ type: 'NOT_FOUND', message: 'gone' }] })).transport, ...instant });
  // A missing repository is an error beside usable data, not a failed query.
  assert.deepEqual((await graphql(working, '{ viewer { login } }')).data, { viewer: { login: 'acme' } });
  const broken = createGitHubClient({ token: 'secret', apiBase: API, transport: script(json(502, {})).transport, ...instant, attempts: 1 });
  await assert.rejects(graphql(broken, '{ viewer { login } }'), /GraphQL query failed: HTTP 502/);
});

test('the pool keeps the input order with a bounded number in flight', async () => {
  let inFlight = 0;
  let peak = 0;
  const result = await mapPool([1, 2, 3, 4, 5, 6, 7], 3, async n => {
    peak = Math.max(peak, ++inFlight);
    await new Promise(done => setTimeout(done, (8 - n) % 3));
    inFlight--;
    return n * 10;
  });
  assert.deepEqual(result, [10, 20, 30, 40, 50, 60, 70]);
  assert.equal(peak, 3);
});

test('the token comes from the environment, then from a signed-in GitHub CLI', () => {
  const cli = [];
  const ghToken = () => { cli.push(true); return 'from-cli'; };
  assert.equal(resolveToken({ env: { GITHUB_TOKEN: 'actions' }, ghToken }), 'actions');
  assert.equal(resolveToken({ env: { GH_TOKEN: 'gh' }, ghToken }), 'gh');
  assert.equal(resolveToken({ env: {}, ghToken }), 'from-cli');
  assert.deepEqual(cli, [true]);
  assert.throws(() => resolveToken({ env: {}, ghToken: () => '' }), /GITHUB_TOKEN is required/);
});
