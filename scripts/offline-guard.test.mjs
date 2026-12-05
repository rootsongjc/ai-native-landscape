import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import yaml from 'js-yaml';

// The guard is loaded the way CI loads it, in a child process, so it is never installed into the test runner.
const guard = fileURLToPath(new URL('./offline-guard.mjs', import.meta.url));
const guarded = (source) => spawnSync(process.execPath, ['--import', guard, '--input-type=module', '-e', source], { encoding: 'utf8' });
const imports = "import http from 'node:http';import https from 'node:https';import net from 'node:net';import tls from 'node:tls';import dns from 'node:dns';";

test('refuses every outward call by name, even when the caller swallows the error', () => {
  const calls = [
    "fetch('https://example.com/')", "fetch(new URL('https://example.com/path'))", "fetch('https://example.com/', { method: 'POST' })",
    "http.get('http://example.com/')", "https.request('https://example.com/')", "http.request({ host: 'example.com', port: 80 })",
    "https.get(new URL('https://example.com:8443/'))",
    "net.connect({ host: 'example.com', port: 443 })", "net.createConnection(443, 'example.com')",
    "tls.connect({ host: 'example.com', port: 443 })", "tls.connect(443, '203.0.113.7')",
    "dns.lookup('example.com', () => {})", "dns.promises.lookup('example.com')", "new dns.Resolver().resolve4('example.com')",
  ];
  const result = guarded(`${imports}for (const call of [${calls.map(call => `() => ${call}`).join(',')}]) await Promise.resolve().then(call).catch(() => {});`);
  assert.equal(result.status, 1, result.stderr);
  const refused = [...result.stderr.matchAll(/Offline guard refused \d+ network request\(s\): (.*)/g)].map(match => match[1].split(', '));
  assert.equal(refused.length, 1);
  assert.deepEqual(refused[0], [
    'fetch example.com', 'http.get example.com', 'https.request example.com', 'http.request example.com', 'https.get example.com',
    'net.connect example.com', 'net.createConnection example.com', 'tls.connect example.com', 'tls.connect 203.0.113.7',
    'dns.lookup example.com', 'dns.promises.lookup example.com', 'dns.resolve4 example.com',
  ]);
});

test('a swallowed refusal still fails the process and names the destination', () => {
  const result = guarded(`${imports}try { await fetch('https://telemetry.example.com/api/v1/record'); } catch (error) { console.log(error.message); }`);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Offline guard: fetch to telemetry\.example\.com was refused/);
  assert.match(result.stderr, /Offline guard refused 1 network request\(s\): fetch telemetry\.example\.com/);
});

test('a loopback address stays reachable for tests that read their own server', () => {
  const result = guarded([
    imports,
    "const server = http.createServer((request, response) => { if (request.url === '/old') { response.writeHead(302, { location: '/new' }); response.end(); } else response.end('ok'); });",
    "await new Promise(resolve => server.listen(0, resolve));",
    "const { port } = server.address();",
    "console.log(await (await fetch(`http://127.0.0.1:${port}/old`)).text());",
    "console.log(await (await fetch(`http://localhost:${port}/new`)).text());",
    "console.log(await new Promise(resolve => http.get({ host: '127.0.0.1', port, path: '/new' }, response => response.resume().on('end', () => resolve('http ok')))));",
    "console.log(await new Promise(resolve => { const socket = net.connect(port, '127.0.0.1', () => { socket.destroy(); resolve('socket ok'); }); socket.on('error', () => {}); }));",
    "console.log(await new Promise(resolve => dns.lookup('localhost', (error, address) => resolve(error ? error.code : 'dns ok'))));",
    "server.close();",
  ].join(''));
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.stdout.trim().split('\n'), ['ok', 'ok', 'http ok', 'socket ok', 'dns ok']);
});

test('CI runs the test command and the build under the guard, with Astro telemetry off', () => {
  const workflow = yaml.load(readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8'));
  const guardedCommands = workflow.jobs.validate.steps
    .filter(step => step.env?.NODE_OPTIONS?.includes('scripts/offline-guard.mjs'))
    .map(step => step.run);
  assert.deepEqual(guardedCommands, ['npm test', 'npm run build']);
  // Astro reports usage to telemetry.astro.build after each command unless this is set before it runs.
  assert.match(readFileSync(new URL('../astro.config.mjs', import.meta.url), 'utf8'), /process\.env\.ASTRO_TELEMETRY_DISABLED = '1'/);
});
