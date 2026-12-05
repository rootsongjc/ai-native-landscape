// Shared GitHub access for the maintenance scripts. Everything that talks to GitHub goes
// through one client, so that a run uses one token, one request count and one set of rules:
//
// - every request has a timeout;
// - a timeout, a connection error, 403, 429 and a 5xx are retried a bounded number of
//   times, honouring `retry-after`, and are reported as transient, never as a dead source;
// - the rate limit is read from every response. The run stops cleanly, with a partial
//   report, when the budget is exhausted or runs low, instead of failing request by request.
//
// Tests inject a fake transport, a fake API base and a fake clock. Nothing here is called
// at import time.
import { execFileSync } from 'node:child_process';

export const GITHUB_API = 'https://api.github.com';
export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export class RateLimitStopped extends Error {
  constructor(message, { remaining = null, limit = null, reset = null } = {}) {
    super(message);
    this.name = 'RateLimitStopped';
    Object.assign(this, { remaining, limit, reset });
  }
}

export const retryAfterMs = (response, now = Date.now()) => {
  const header = response.headers?.get?.('retry-after');
  if (header === undefined || header === null || header === '') return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(header);
  return Number.isFinite(date) ? Math.max(0, date - now) : null;
};

// Resolves the response of the last attempt. A transport that throws (timeout, reset
// connection) resolves as status 0, so that callers classify instead of catching. `onResponse`
// sees every attempt and may throw to end the request at once, which is how a rate limit is
// read before it would be retried.
export function createRequester({ transport = fetch, timeoutMs = 20000, attempts: defaultAttempts = 3, wait = sleep, backoffMs = 1000, maxWaitMs = 60000, now = Date.now, onResponse = () => {} } = {}) {
  if (defaultAttempts < 1) throw new Error("attempts must be at least 1");
  let requests = 0;
  // A body that fails to read (the connection drops after the headers arrived) is a failed
  // request, not an empty answer: it is retried and then reported as transient.
  const normalize = async response => {
    if (typeof response?.text !== 'function') return { status: 0, headers: new Headers(), body: '', error: response };
    return { status: response.status, headers: response.headers, body: await response.text() };
  };
  const request = async (url, init = {}) => {
    let response;
    const attempts = init.attempts || defaultAttempts;
    for (let attempt = 1; ; attempt += 1) {
      requests += 1;
      try {
        response = await normalize(await transport(url, { ...init, signal: AbortSignal.timeout(timeoutMs) }));
      } catch (error) {
        response = { status: 0, headers: new Headers(), body: '', error };
      }
      onResponse(response, url);
      const transient = response.status === 0 || response.status === 403 || response.status === 429 || response.status >= 500;
      if (!transient || attempt >= attempts) return response;
      const advised = retryAfterMs(response, now());
      await wait(Math.min(maxWaitMs, advised ?? backoffMs * attempt));
    }
  };
  return { request, get requests() { return requests; } };
}

// The transport never gets a token unless one is set, and a different host never gets it at all.
export function createGitHubClient({ token = '', apiBase = GITHUB_API, userAgent = 'ai-native-landscape', reserve = 20, ...requesterOptions } = {}) {
  // REST and GraphQL have separate limits. Each is tracked under its own resource name, the
  // one GitHub sends (x-ratelimit-resource), so that a low budget of one never stops the other.
  const budgets = {};
  const resourceOf = url => url.pathname === '/graphql' ? 'graphql' : 'core';
  const budgetOf = url => budgets[resourceOf(url)];
  // The time at which the limit resets, for the maintainer who reads a stopped report.
  const resetsAt = budget => budget?.reset ? ` It resets at ${new Date(budget.reset * 1000).toISOString().replace('T', ' ').slice(0, 16)} UTC.` : '';
  const requester = createRequester({
    ...requesterOptions,
    onResponse: (response, url) => {
      // The limit is read from every answer, including one that is about to be retried.
      // The names GitHub sends: x-ratelimit-limit, x-ratelimit-remaining, x-ratelimit-reset, x-ratelimit-resource.
      const header = response.headers.get('x-ratelimit-remaining');
      if (header !== null && header.trim() !== '' && Number.isFinite(Number(header))) {
        budgets[response.headers.get('x-ratelimit-resource') || resourceOf(url)] = {
          remaining: Number(header),
          limit: Number(response.headers.get('x-ratelimit-limit')) || null,
          reset: Number(response.headers.get('x-ratelimit-reset')) || null,
        };
      }
      const budget = budgetOf(url);
      // A secondary limit answers 403 or 429 with a remaining budget and a retry-after: that one is retried.
      if ((response.status === 403 || response.status === 429) && budget?.remaining === 0) {
        throw new RateLimitStopped(`GitHub rate limit reached after ${requester.requests} request(s).${resetsAt(budget)}`, budget);
      }
    },
  });
  const request = async (path, { method = 'GET', body, accept = 'application/vnd.github+json', query, keepReserve = true, retry = true } = {}) => {
    const url = new URL(path, apiBase);
    // An absolute address from an API response must still point at the API: the token never leaves it.
    if (url.origin !== new URL(apiBase).origin) throw new Error(`Refusing to send the GitHub token to ${url.origin}`);
    for (const [key, value] of Object.entries(query || {})) url.searchParams.set(key, value);
    const budget = budgetOf(url);
    // Stop before the limit is reached: the last requests are kept for writing the report.
    if (keepReserve && budget && budget.remaining <= reserve) {
      throw new RateLimitStopped(`GitHub rate limit low: ${budget.remaining} of ${budget.limit ?? '?'} requests left, stopping to keep a reserve of ${reserve}.${resetsAt(budget)}`, budget);
    }
    const response = await requester.request(url, {
      // A creation that is not idempotent (a new issue) is not replayed after an ambiguous failure.
      attempts: retry ? undefined : 1,
      method,
      headers: {
        Accept: accept,
        'User-Agent': userAgent,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { ...response, ok: response.status >= 200 && response.status < 300, resource: resourceOf(url), json: () => JSON.parse(response.body) };
  };
  return { request, apiBase, get requests() { return requester.requests; }, remaining: resource => budgets[resource]?.remaining ?? null };
};

// A GraphQL query. GraphQL answers 200 with an `errors` list, so rate limits surface there too.
export async function graphql(client, query, { variables } = {}) {
  const response = await client.request('/graphql', { method: 'POST', body: { query, variables } });
  if (!response.ok) throw new Error(`GraphQL query failed: HTTP ${response.status}`);
  const payload = response.json();
  if (payload.errors?.some(error => /RATE_LIMITED/.test(error.type || ''))) {
    throw new RateLimitStopped(`GitHub GraphQL rate limit reached after ${client.requests} request(s).`);
  }
  return payload;
}

// Runs `task` over `items` with at most `concurrency` in flight, preserving input order.
export async function mapPool(items, concurrency, task) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    for (let index; (index = next++) < items.length;) results[index] = await task(items[index], index);
  }));
  return results;
}

// GITHUB_TOKEN in Actions; an authenticated GitHub CLI for a run from a terminal.
export function resolveToken({ env = process.env, ghToken = defaultGhToken } = {}) {
  const token = env.GITHUB_TOKEN || env.GH_TOKEN || '';
  if (token) return token;
  const fromCli = ghToken();
  if (fromCli) return fromCli;
  throw new Error('GITHUB_TOKEN is required, or sign in with the GitHub CLI (gh auth login).');
}

function defaultGhToken() {
  try {
    return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 10000 }).trim();
  } catch {
    return '';
  }
}
