// Preload this file to hold a Node.js process tree offline:
//
//   NODE_OPTIONS="--import $PWD/scripts/offline-guard.mjs" npm test
//
// The ordinary build and the default test command must make no network requests, so CI
// runs both with this guard. It covers every way the repository's code can reach out:
// fetch, the http and https clients, TCP and TLS sockets (net, tls) and DNS. A call that
// would leave the machine is refused with an error and recorded. A loopback address is
// allowed, because tests read pages from a server they start themselves.
//
// A process that tried to reach the network exits non-zero even when the caller swallowed
// the error, so a refused request cannot pass unnoticed. NODE_OPTIONS is inherited by every
// child process, so a build tool's workers are covered as well.
import dns from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import tls from 'node:tls';
import { syncBuiltinESMExports } from 'node:module';

const loopback = host => {
  const value = String(host || '').toLowerCase().replace(/^\[|\]$/g, '');
  return value === 'localhost' || value.endsWith('.localhost') || value === '::1' || value === '::' ||
    value === '0.0.0.0' || /^127(\.\d+){3}$/.test(value) || value === '::ffff:127.0.0.1';
};

// The host a call would reach. An empty string is a local pipe, null is a destination that cannot be told.
const destination = (first, second) => {
  // net.connect normalizes its arguments and hands Socket.connect an array.
  if (Array.isArray(first)) return destination(...first);
  if (first && typeof first === 'object') {
    if (first.socketPath || (first.path && !first.port)) return '';
    if (first.url) return new URL(first.url).hostname;
    return String(first.hostname || first.host || (first.port ? 'localhost' : '')).replace(/:\d+$/, '') || null;
  }
  if (typeof first === 'string' && /^https?:\/\//.test(first)) return new URL(first).hostname;
  if (typeof first === 'number' || /^\d+$/.test(String(first))) return typeof second === 'string' ? second : 'localhost';
  if (typeof first === 'string' && first && !first.includes('/') && !first.includes(':')) return first; // dns.lookup(hostname)
  return first ? '' : null;
};

const violations = new Set();
const check = (transport, ...args) => {
  const host = destination(...args);
  if (host === null || (host && !loopback(host))) {
    violations.add(`${transport} ${host || 'an unknown host'}`);
    throw new Error(`Offline guard: ${transport} to ${host || 'an unknown host'} was refused. This command must run without network requests.`);
  }
  return true;
};
const guard = (transport, call) => function (...args) {
  check(transport, ...args);
  return call.apply(this, args);
};

net.connect = guard('net.connect', net.connect);
net.createConnection = guard('net.createConnection', net.createConnection);
net.Socket.prototype.connect = guard('socket.connect', net.Socket.prototype.connect);
tls.connect = guard('tls.connect', tls.connect);
http.request = guard('http.request', http.request);
http.get = guard('http.get', http.get);
https.request = guard('https.request', https.request);
https.get = guard('https.get', https.get);
dns.lookup = guard('dns.lookup', dns.lookup);
dns.promises.lookup = guard('dns.promises.lookup', dns.promises.lookup);
for (const resolver of [dns.Resolver?.prototype, dns.promises?.Resolver?.prototype].filter(Boolean)) {
  for (const name of Object.getOwnPropertyNames(resolver)) {
    if (name.startsWith('resolve') || name === 'reverse') resolver[name] = guard(`dns.${name}`, resolver[name]);
  }
}
// fetch checks its own URL here; a server socket (net.Server.listen) is left alone.
const originFetch = globalThis.fetch;
globalThis.fetch = function (resource, init) {
  check('fetch', resource);
  return originFetch.call(this, resource, init);
};
syncBuiltinESMExports();

process.on('exit', code => {
  if (violations.size && code === 0) process.exitCode = 1;
  if (violations.size) console.error(`Offline guard refused ${violations.size} network request(s): ${[...violations].join(', ')}`);
});
