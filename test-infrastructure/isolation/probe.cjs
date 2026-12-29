'use strict';
// Fixed offline feature probe; no arbitrary script, shell, arguments or network.
const fs = require('node:fs');
const path = require('node:path');
const policy = require('./contract-v1.cjs');
const parent = policy.validate(JSON.parse(fs.readFileSync(process.env.TASKRITE_TEST_CONTRACT, 'utf8')));
const file = path.join(path.dirname(process.env.TASKRITE_TEST_CONTRACT), `probe-${process.pid}.json`);
fs.writeFileSync(file, JSON.stringify({ ...parent, ownerPid: process.pid, mode: 'offline', origins: [] }), {
  flag: 'wx',
});
process.env.TASKRITE_TEST_CONTRACT = file;
require('./node-guard.cjs');
process.once('exit', () => fs.unlinkSync(file));
import('node:fs').then(
  () => console.log(true),
  () => console.log(false),
);
