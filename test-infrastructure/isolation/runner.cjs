'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const p = require('./contract-v1.cjs');
const { parseFrontendArgs } = require('./frontend-args.cjs');
const [harness, ...args] = process.argv.slice(2);
const registry = require('./registry.json');
const root = path.resolve(__dirname, '../../.tmp/test-runs');
const directory = path.join(root, crypto.randomUUID().replaceAll('-', ''));
const logFile = path.join(directory, 'output.log');
fs.mkdirSync(directory, { recursive: true });

/** Runs the harness and copies what it prints to the terminal and to the log. */
function run(childArgs, { env, watch }) {
  const log = fs.openSync(logFile, 'wx');
  const child = spawn(process.execPath, childArgs, {
    env,
    cwd: path.resolve(__dirname, '../..'),
    stdio: [watch ? 'inherit' : 'ignore', 'pipe', 'pipe'],
  });
  for (const stream of ['stdout', 'stderr'])
    child[stream].on('data', chunk => {
      fs.writeSync(log, chunk);
      process[stream].write(chunk);
    });
  return new Promise(resolve => {
    let error;
    child.on('error', reason => (error = reason));
    child.on('close', (status, signal) => {
      fs.closeSync(log);
      resolve({ status, signal, error });
    });
  });
}

function statusOf(child, watch) {
  // Jest ends a watch session without an error even when tests failed, so it is never reported as a pass.
  if (child.status === 0) return watch ? 'WATCH_ENDED' : 'PASS';
  if (child.error) return /EPERM|EACCES/.test(child.error.code || '') ? 'BLOCKED_ENVIRONMENT' : 'FAIL_ISOLATION';
  const output = fs.readFileSync(logFile, 'utf8');
  if (/FAIL_ISOLATION/.test(output)) return 'FAIL_ISOLATION';
  return /EPERM|EACCES|BLOCKED_ENVIRONMENT/.test(output) ? 'BLOCKED_ENVIRONMENT' : 'FAIL_PRODUCT';
}

async function main() {
  p.proxies(process.env);
  if (process.env.NODE_OPTIONS || process.env.NODE_PATH) p.reject('UNTRUSTED_NODE_OVERRIDE');
  const entry = registry[harness];
  if (!entry) p.reject('UNREGISTERED_HARNESS');
  if (entry.native) p.nativePrerequisite();
  if (process.env.REACT_APP_API_BASE_URL !== undefined) p.origin(process.env.REACT_APP_API_BASE_URL);
  if (process.env.VITE_API_BASE_URL !== undefined) p.origin(process.env.VITE_API_BASE_URL);
  const client = require('../../release/client-env.cjs').normalize(process.env);
  const { harnessArgs, watch } = harness === 'frontend' ? parseFrontendArgs(args) : { harnessArgs: args, watch: false };
  const env = {
    ...process.env,
    ...client,
    CI: 'true',
    BROWSER: 'none',
    NODE_ENV: 'test',
    TASKRITE_TEST_BUILD: '1',
    REACT_APP_API_BASE_URL: 'http://127.0.0.1:1',
    VITE_API_BASE_URL: 'http://127.0.0.1:1',
  };
  // No implicit public origin; this deliberately unowned placeholder cannot connect.
  const childArgs = [path.join(__dirname, 'bootstrap.cjs'), directory, harness, ...harnessArgs];
  const child = await run(childArgs, { env, watch });
  return { harness, status: statusOf(child, watch), exitCode: child.status, signal: child.signal };
}

// Ctrl+C also reaches the harness; the runner waits for it so that the result is still recorded.
process.on('SIGINT', () => {});
main()
  .catch(e => ({
    harness,
    status: e.code === 'BLOCKED_ENVIRONMENT' ? 'BLOCKED_ENVIRONMENT' : 'FAIL_ISOLATION',
    reason: e.code || 'STARTUP_ERROR',
  }))
  .then(outcome => {
    const result = { ...outcome, runId: path.basename(directory) };
    const succeeded = ['PASS', 'WATCH_ENDED'].includes(result.status);
    fs.writeFileSync(path.join(directory, 'result.json'), JSON.stringify(result, null, 2), { flag: 'wx' });
    console.log(JSON.stringify({ ...result, evidence: path.relative(process.cwd(), directory) }));
    if (!succeeded && fs.existsSync(logFile)) console.error(`Test output: ${logFile}`);
    process.exitCode = succeeded ? 0 : 1;
  });
