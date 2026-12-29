'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const policy = require('./contract-v1.cjs');
const [directory, harness, ...args] = process.argv.slice(2);
const registry = require('./registry.json');
const entry = registry[harness];
if (!entry || !entry.script) policy.reject('UNREGISTERED_HARNESS');
if (entry.native) policy.nativePrerequisite();
const c = {
  version: policy.VERSION,
  runId: path.basename(directory),
  ownerPid: process.pid,
  harness,
  mode: entry.mode,
  origins: [],
};
c.implementationSha256 = Object.fromEntries(
  fs
    .readdirSync(__dirname)
    .filter(name => /\.(cjs|json)$/.test(name))
    .map(name => [
      name,
      crypto
        .createHash('sha256')
        .update(fs.readFileSync(path.join(__dirname, name)))
        .digest('hex'),
    ]),
);
policy.validate(c);
policy.proxies(process.env);
const manifest = path.join(directory, 'contract.json');
fs.writeFileSync(manifest, JSON.stringify(c, null, 2), { flag: 'wx' });
process.env.TASKRITE_TEST_CONTRACT = manifest;
process.env.TASKRITE_TEST_RUN_ID = c.runId;
require('./node-guard.cjs');
// Registry supplies the executable, never a caller-provided script path.
const script = entry.script.startsWith('node_modules/')
  ? path.resolve(entry.script)
  : path.resolve(__dirname, entry.script);
process.argv = [process.execPath, script, ...args];
require(script);
