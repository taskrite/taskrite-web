'use strict';
// Defense in depth for cooperative Node harnesses, NOT an OS security boundary.
const policy = require('./contract-v1.cjs');
const c = policy.read();
const net = require('node:net');
const dns = require('node:dns');
const child = require('node:child_process');
const owned = new Map();
const fs = require('node:fs');
const path = require('node:path');
const observedConnections = new Set();
const evidenceFile = path.join(path.dirname(process.env.TASKRITE_TEST_CONTRACT), 'network-ownership.jsonl');
function record(event, origin) {
  // Origin only: never URL path, headers, body, credentials or connection strings.
  fs.appendFileSync(evidenceFile, JSON.stringify({ event, origin, runId: c.runId, ownerPid: process.pid }) + '\n', {
    mode: 0o600,
  });
}
const denied = what => () => policy.reject(what);
const originalListen = net.Server.prototype.listen;
net.Server.prototype.listen = function (...args) {
  let port, host;
  if (typeof args[0] === 'object') ({ port, host } = args[0]);
  else [port, host] = args;
  if (c.mode !== 'owned-node' || port !== 0 || !['127.0.0.1', '::1'].includes(host))
    policy.reject('EPHEMERAL_LOOPBACK_BIND_REQUIRED');
  this.prependOnceListener('listening', () => {
    const a = this.address();
    const key = `http://${a.family === 'IPv6' ? '[::1]' : '127.0.0.1'}:${a.port}`;
    owned.set(key, this);
    record('LISTEN_OWNED', key);
    this.once('close', () => {
      owned.delete(key);
      record('CLOSED_PERMISSION_REMOVED', key);
    });
  });
  return originalListen.apply(this, args);
};
const connect = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const a = Array.isArray(args[0]) ? args[0] : args;
  let port, host;
  if (a[0] && typeof a[0] === 'object') {
    port = a[0].port;
    host = a[0].host || a[0].hostname;
  } else [port, host] = a;
  if (!['127.0.0.1', '::1'].includes(host)) policy.reject('SOCKET_HOST_FORBIDDEN');
  const origin = policy.target(`http://${host === '::1' ? '[::1]' : host}:${port}`, owned);
  policy.proxies(process.env);
  if (!observedConnections.has(origin)) {
    observedConnections.add(origin);
    record('CONNECT_OWNED', origin);
  }
  return connect.apply(this, args);
};
for (const mod of [require('node:http'), require('node:https')]) {
  for (const name of ['request', 'get']) {
    const original = mod[name];
    mod[name] = function (...args) {
      const first = args[0];
      let value;
      if (typeof first === 'string' || first instanceof URL) value = String(first);
      else if (first) {
        if (first.socketPath || first.createConnection || first.lookup)
          policy.reject('HTTP_CUSTOM_TRANSPORT_FORBIDDEN');
        value = `${first.protocol || (mod === require('node:https') ? 'https:' : 'http:')}//${first.hostname || first.host}:${first.port}${first.path || '/'}`;
      }
      if (args[1] && typeof args[1] === 'object' && (args[1].createConnection || args[1].lookup || args[1].socketPath))
        policy.reject('HTTP_CUSTOM_TRANSPORT_FORBIDDEN');
      policy.target(value, owned);
      policy.proxies(process.env);
      return original.apply(this, args);
    };
  }
}
// Numeric loopback does not require DNS; Node also uses lookup when binding it.
dns.lookup = function (name, options, callback) {
  if (!['127.0.0.1', '::1'].includes(name)) policy.reject('DNS_FORBIDDEN');
  if (typeof options === 'function') {
    callback = options;
    options = {};
  }
  const address = { address: name, family: name === '::1' ? 6 : 4 };
  process.nextTick(() => (options && options.all ? callback(null, [address]) : callback(null, name, address.family)));
};
for (const key of Object.keys(dns)) if (/^(resolve|reverse|setServers)/.test(key)) dns[key] = denied('DNS_FORBIDDEN');
for (const key of Object.keys(dns.promises))
  if (typeof dns.promises[key] === 'function') dns.promises[key] = denied('DNS_FORBIDDEN');
dns.Resolver = denied('DNS_RESOLVER_FORBIDDEN');
dns.promises.Resolver = dns.Resolver;
for (const key of ['connect', 'createConnection']) require('node:tls')[key] = denied('TLS_FORBIDDEN');
require('node:dgram').createSocket = denied('UDP_FORBIDDEN');
require('node:worker_threads').Worker = denied('WORKER_FORBIDDEN');
const spawnSync = child.spawnSync;
for (const key of ['spawn', 'fork', 'exec', 'execFile', 'execSync', 'execFileSync', 'spawnSync'])
  child[key] = denied('CHILD_PROCESS_FORBIDDEN');
child.spawnSync = function (file, args, options) {
  const probe = 'import("node:fs").then(() => console.log(true), () => console.log(false));';
  if (
    !['node', process.execPath].includes(file) ||
    args?.length !== 2 ||
    args[0] !== '--eval' ||
    args[1] !== probe ||
    options?.shell
  )
    policy.reject('CHILD_PROCESS_FORBIDDEN');
  // This exact, constant Jest capability probe has no target or user code.
  // Re-preload through the bootstrap so PID ownership is minted for the child.
  return spawnSync(process.execPath, [require.resolve('./probe.cjs')], { ...options, env: { ...process.env } });
};
globalThis.fetch = denied('FETCH_FORBIDDEN_USE_OWNED_HTTP');
if ('WebSocket' in globalThis) globalThis.WebSocket = denied('NATIVE_WEBSOCKET_FORBIDDEN');
require('node:module').syncBuiltinESMExports();
process[Symbol.for('taskrite.isolation.v1')] = { version: c.version, owned };
net.Server.prototype[Symbol.for('taskrite.isolation.v1')] = c.version;
