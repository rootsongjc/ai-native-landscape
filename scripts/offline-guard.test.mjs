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
const refused = result => [...result.stderr.matchAll(/Offline guard refused \d+ network request\(s\): (.*)/g)].map(match => match[1].split(', '));

test('refuses every outward call by name, even when the caller swallows the error', () => {
  const calls = [
    "fetch('https://example.com/')", "fetch(new URL('https://example.com/path'))", "fetch('https://example.com/', { method: 'POST' })",
    "http.get('http://example.com/')", "https.request('https://example.com/')", "http.request({ host: 'example.com', port: 80 })",
    "https.get(new URL('https://example.com:8443/'))", "http.request({ host: 'example.com:8080', path: '/' })",
    "net.connect({ host: 'example.com', port: 443 })", "net.createConnection(443, 'example.com')", "net.connect(443, 'example.com')",
    "tls.connect({ host: 'example.com', port: 443 })", "tls.connect(443, '203.0.113.7')", "tls.connect({ host: '[2001:db8::1]:443' })",
    "dns.lookup('example.com', () => {})", "dns.promises.lookup('example.com')",
  ];
  const result = guarded(`${imports}for (const call of [${calls.map(call => `() => ${call}`).join(',')}]) await Promise.resolve().then(call).catch(() => {});`);
  assert.equal(result.status, 1, result.stderr);
  assert.deepEqual(refused(result), [[
    'fetch to example.com', 'http.get to example.com', 'https.request to example.com', 'http.request to example.com', 'https.get to example.com',
    'net.connect to example.com', 'net.createConnection to example.com', 'tls.connect to example.com',
    'tls.connect to 203.0.113.7', 'tls.connect to 2001:db8::1', 'dns.lookup to example.com', 'dns.promises.lookup to example.com',
  ]]);
});

test('a DNS resolver query is refused whatever name it asks for, on the module, its promise form and a Resolver', () => {
  // Node binds the module-level resolve functions before a preload runs, so patching the
  // prototype alone leaves them open. They send a query to the configured DNS server.
  const result = guarded([
    imports,
    "import { resolve4, reverse } from 'node:dns';",
    "for (const call of [",
    "  () => dns.resolve4('localhost', () => {}), () => dns.resolve4('example.com', () => {}), () => resolve4('example.com', () => {}),",
    "  () => dns.reverse('1.0.0.127', () => {}), () => reverse('1.0.0.127', () => {}), () => dns.promises.resolve4('example.com'),",
    "  () => dns.promises.reverse('1.0.0.127'), () => new dns.Resolver().resolve4('example.com'), () => new dns.promises.Resolver().resolve6('example.com'),",
    "  () => dns.resolveTxt('example.com', () => {}), () => dns.resolveSrv('example.com', () => {}), () => dns.resolveAny('example.com', () => {}),",
    "]) await Promise.resolve().then(call).catch(() => {});",
  ].join(''));
  assert.equal(result.status, 1, result.stderr);
  assert.equal(refused(result).length, 1);
  const names = refused(result)[0].map(entry => entry.split(' (')[0]);
  assert.deepEqual(names, [
    'dns.resolve4', 'dns.reverse', 'dns.promises.resolve4', 'dns.promises.reverse',
    'dns.promises.Resolver.resolve6', 'dns.resolveTxt', 'dns.resolveSrv', 'dns.resolveAny',
  ], 'each distinct entry point is named once, in the order first called');
  assert.ok(refused(result)[0].every(entry => entry.endsWith(' (it sends a query to the configured DNS server)')));
});

test('a swallowed refusal still fails the process and names the destination', () => {
  const result = guarded(`${imports}try { await fetch('https://telemetry.example.com/api/v1/record'); } catch (error) { console.log(error.message); }`);
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Offline guard: fetch to telemetry\.example\.com was refused/);
  assert.match(result.stderr, /Offline guard refused 1 network request\(s\): fetch to telemetry\.example\.com/);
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

test('a local form that is not a host name is not mistaken for one', () => {
  // A bare IPv6 loopback literal keeps its colons, and a socket path is a local pipe, not a host name.
  const result = guarded([
    imports,
    "const settled = promise => promise.then(() => 'connected', error => error.code || error.message);",
    "console.log(await settled(new Promise((resolve, reject) => { const socket = net.connect({ host: '::1', port: 1 }); socket.on('connect', resolve); socket.on('error', reject); })));",
    "console.log(await settled(new Promise((resolve, reject) => { const socket = net.connect('server.sock'); socket.on('connect', resolve); socket.on('error', reject); })));",
    "console.log(await settled(new Promise((resolve, reject) => { const socket = net.connect({ path: 'server.sock' }); socket.on('connect', resolve); socket.on('error', reject); })));",
    "console.log(await settled(new Promise((resolve, reject) => { const socket = net.connect({ host: '127.0.0.1:1', port: 1 }); socket.on('connect', resolve); socket.on('error', reject); })));",
  ].join(''));
  // The three local calls may connect or fail on their own (an IPv6 stack can be absent, the pipe need not exist); none is refused.
  assert.equal(result.status, 1, result.stderr);
  const lines = result.stdout.trim().split('\n');
  assert.equal(lines.length, 4);
  assert.ok(lines.slice(0, 3).every(line => !line.includes('Offline guard')), lines.join(' | '));
  assert.match(lines[3], /^Offline guard: net\.connect to 127\.0\.0\.1 was refused/, 'a host that carries a port is not a loopback address');
  assert.match(result.stderr, /Offline guard refused 1 network request\(s\): net\.connect to 127\.0\.0\.1/);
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
