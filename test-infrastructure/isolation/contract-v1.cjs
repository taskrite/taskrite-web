'use strict';
const fs = require('node:fs');
const crypto = require('node:crypto');
const VERSION = 'TestIsolationContract/V1';
function reject(code) {
  const e = new Error(`FAIL_ISOLATION:${code}`);
  e.code = code;
  throw e;
}
function nativePrerequisite() {
  return require('./native-admission.cjs').verify();
}
function origin(value) {
  if (typeof value !== 'string' || !value) reject('EXPLICIT_ORIGIN_REQUIRED');
  // Validate raw authority BEFORE WHATWG canonicalizes 127.1/integer/hex IPs.
  if (!/^(https?|wss?):\/\/(127\.0\.0\.1|\[::1\]):([1-9][0-9]{0,4})\/?$/.test(value))
    reject('LITERAL_LOOPBACK_ORIGIN_REQUIRED');
  const u = new URL(value);
  if (+u.port < 1 || +u.port > 65535) reject('EXPLICIT_NONDEFAULT_PORT_REQUIRED');
  return u.origin;
}
function proxies(env) {
  for (const key of Object.keys(env))
    if (/^(https?|all|npm_config)_proxy$/i.test(key) && env[key]) reject('PROXY_FORBIDDEN');
  if (env.NODE_USE_ENV_PROXY && env.NODE_USE_ENV_PROXY !== '0') reject('PROXY_FORBIDDEN');
}
function validate(c) {
  if (
    !c ||
    c.version !== VERSION ||
    !/^[a-f0-9]{32}$/.test(c.runId || '') ||
    !['offline', 'owned-node'].includes(c.mode) ||
    !Number.isInteger(c.ownerPid) ||
    c.ownerPid < 1
  )
    reject('INVALID_CONTRACT');
  if (!Array.isArray(c.origins)) reject('INVALID_ORIGINS');
  c.origins.forEach(origin);
  if (c.mode === 'offline' && c.origins.length) reject('OFFLINE_ORIGIN_FORBIDDEN');
  return c;
}
function read(environment = process.env) {
  if (!environment.TASKRITE_TEST_CONTRACT) reject('CONTRACT_REQUIRED');
  const c = validate(JSON.parse(fs.readFileSync(environment.TASKRITE_TEST_CONTRACT, 'utf8')));
  if (c.runId !== environment.TASKRITE_TEST_RUN_ID || c.ownerPid !== process.pid) reject('CONTRACT_OWNERSHIP_MISMATCH');
  proxies(environment);
  return c;
}
function digest(c) {
  return crypto.createHash('sha256').update(JSON.stringify(c)).digest('hex');
}
function build(environment, c) {
  const client = require('../../release/client-env.cjs').normalize(environment);
  validate(c);
  const apiOrigin = origin(client.VITE_API_BASE_URL);
  if (!c.origins.includes(apiOrigin)) reject('BUILD_ORIGIN_NOT_REGISTERED');
  return {
    artifactKind: 'isolated-test',
    contractVersion: VERSION,
    runId: c.runId,
    contractSha256: digest(c),
    apiUrl: apiOrigin,
    apiOrigin,
    deploymentMode: 'SaaS',
    environment: { VITE_API_BASE_URL: apiOrigin, VITE_DEPLOYMENT_MODE: 'SaaS' },
  };
}
function target(value, owned) {
  let u;
  try {
    u = new URL(value);
  } catch {
    reject('INVALID_TARGET');
  }
  const authority = /^(https?|wss?):\/\/([^/]+)/.exec(value);
  if (!authority || !/^(127\.0\.0\.1|\[::1\]):[1-9][0-9]{0,4}$/.test(authority[2]) || u.username || u.password)
    reject('TARGET_AUTHORITY_FORBIDDEN');
  const normalized = u.origin.replace(/^ws/, 'http');
  if (!owned.has(normalized)) reject('LISTENER_NOT_OWNED');
  return normalized;
}
function sql(spec, c, lease) {
  validate(c);
  if (
    !spec ||
    spec.instance !== '(localdb)\\MSSQLLocalDB' ||
    spec.integratedSecurity !== true ||
    spec.attachFile ||
    spec.user ||
    spec.password
  )
    reject('SQL_INSTANCE_FORBIDDEN');
  if (
    spec.catalog !== `TaskRite_Isolation_${c.runId}_Test` ||
    !lease ||
    lease.runId !== c.runId ||
    lease.ownerPid !== c.ownerPid ||
    !/^[a-f0-9]{64}$/.test(lease.nonce || '')
  )
    reject('SQL_OWNERSHIP_REQUIRED');
  return true;
}
function sqlIdentity(actual, spec, lease) {
  if (!actual || actual.isLocalDb !== true || actual.catalog !== spec.catalog || actual.nonce !== lease.nonce)
    reject('SQL_ACTUAL_IDENTITY_MISMATCH');
}
function cleanup(resource, lease, ownerPid) {
  if (!lease || resource !== lease.resource || ownerPid !== lease.ownerPid || !lease.createdByThisRun || !lease.live)
    reject('CLEANUP_OWNERSHIP_REQUIRED');
}
module.exports = {
  VERSION,
  reject,
  nativePrerequisite,
  origin,
  proxies,
  validate,
  read,
  digest,
  build,
  target,
  sql,
  sqlIdentity,
  cleanup,
};
