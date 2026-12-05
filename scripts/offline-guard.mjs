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

// The host an HTTP call or a fetch would reach. An empty string is a local pipe (socketPath),
// null is a destination that cannot be told. A `path` is the request path here, not a pipe.
const destination = (first, second) => {
  if (first && typeof first === 'object') {
    if (first.socketPath) return '';
    if (first.url) return new URL(first.url).hostname;
    // A host is taken as given: Node does not split "host:port" either, so such a call is not a loopback call.
    return String(first.hostname || first.host || (first.port ? 'localhost' : '')) || null;
  }
  if (typeof first === 'string' && /^https?:\/\//.test(first)) return new URL(first).hostname;
  if (typeof first === 'number' || /^\d+$/.test(String(first))) return typeof second === 'string' ? second : 'localhost';
  return first ? '' : null;
};

// A socket call has two forms the HTTP one does not: a string that is not a port is a pipe path
// (net.connect("server.sock")), and `path` without `port` is one too.
const socketDestination = (first, second) => {
  if (Array.isArray(first)) return socketDestination(...first);
  if (typeof first === 'string' && !/^\d+$/.test(first) && !first.includes('://') && second === undefined) return '';
  if (first && typeof first === 'object' && first.path && !first.port && !first.socketPath) return '';
  return destination(first, second);
};
const hostname = first => (typeof first === 'string' ? first : null);

const violations = new Set();
// The destination as a person reads it: without brackets, without a port.
const shown = host => String(host).replace(/^\[([^\]]+)\](?::\d+)?$/, '$1').replace(/^([^:]+):\d+$/, '$1') || 'an unknown host';
const refuse = message => {
  violations.add(message);
  throw new Error(`Offline guard: ${message} was refused. This command must run without network requests.`);
};
const check = (transport, find, ...args) => {
  const host = find(...args);
  if (host === null || (host && !loopback(host))) refuse(`${transport} to ${shown(host)}`);
  return true;
};
const guard = (transport, call, find = destination) => function (...args) {
  check(transport, find, ...args);
  return call.apply(this, args);
};

net.connect = guard('net.connect', net.connect, socketDestination);
net.createConnection = guard('net.createConnection', net.createConnection, socketDestination);
net.Socket.prototype.connect = guard('socket.connect', net.Socket.prototype.connect, socketDestination);
tls.connect = guard('tls.connect', tls.connect, socketDestination);
http.request = guard('http.request', http.request);
http.get = guard('http.get', http.get);
https.request = guard('https.request', https.request);
https.get = guard('https.get', https.get);
// dns.lookup asks the operating system for one name: a loopback name is local, any other leaves.
dns.lookup = guard('dns.lookup', dns.lookup, hostname);
dns.promises.lookup = guard('dns.promises.lookup', dns.promises.lookup, hostname);
// dns.resolve* and reverse send a query to the configured DNS server, whatever name they ask
// for, so they always leave the machine. They are refused on the module, on its promise form
// and on a Resolver: Node binds the module-level functions early, so patching the prototype
// alone does not reach them.
const refuseResolver = name => function () {
  return refuse(`${name} (it sends a query to the configured DNS server)`);
};
for (const name of Object.getOwnPropertyNames(dns.Resolver?.prototype || {}).filter(name => name.startsWith('resolve') || name === 'reverse')) {
  // Both the callback and the promise resolver are built on these methods.
  dns.Resolver.prototype[name] = refuseResolver(`dns.${name}`);
  if (dns.promises?.Resolver?.prototype) dns.promises.Resolver.prototype[name] = refuseResolver(`dns.promises.Resolver.${name}`);
  dns[name] = refuseResolver(`dns.${name}`);
  if (dns.promises?.[name]) dns.promises[name] = refuseResolver(`dns.promises.${name}`);
}
// fetch checks its own URL here. A redirect it follows is caught at the socket level above.
const originFetch = globalThis.fetch;
globalThis.fetch = function (resource, init) {
  check('fetch', destination, resource);
  return originFetch.call(this, resource, init);
};
syncBuiltinESMExports();

process.on('exit', code => {
  if (violations.size && code === 0) process.exitCode = 1;
  if (violations.size) console.error(`Offline guard refused ${violations.size} network request(s): ${[...violations].join(', ')}`);
});
