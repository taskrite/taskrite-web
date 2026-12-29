'use strict';
// Browser acceptance runs on Linux for BOTH Windows- and Linux-built artifacts.
// Windows direct invocation remains fail-closed; no JS-only native fallback.
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const os = require('node:os');
const admission = require('./native-admission.cjs');
try {
  if (process.platform !== 'linux' || process.getuid() === 0) admission.blocked();
  const args = process.argv.slice(2);
  const performance = args.includes('--performance');
  const artifacts = args.filter(arg => arg !== '--performance');
  if (args.length > (performance ? 2 : 1) || artifacts.length > 1 || artifacts.some(arg => arg.startsWith('--')))
    admission.blocked();
  if (process.env.NODE_OPTIONS || process.env.NODE_PATH) throw new Error('FAIL_ISOLATION:UNTRUSTED_NODE_OVERRIDE');
  const root = path.resolve(__dirname, '../..');
  const expected = require('../../release/config.cjs').resolveReleaseConfig(root);
  const artifact = path.resolve(root, artifacts[0] || process.env.BUILD_PATH || 'build');
  if (!artifact.startsWith(root + path.sep)) throw new Error('FAIL_ISOLATION:ARTIFACT_OUTSIDE_WORKSPACE');
  const config = {
    uid: process.getuid(),
    gid: process.getgid(),
    node: process.execPath,
    root,
    home: os.homedir(),
    browsers: process.env.PLAYWRIGHT_BROWSERS_PATH || '',
    apiUrl: expected.apiUrl,
    deploymentMode: expected.deploymentMode,
    artifact,
    performance,
  };
  // Only fixed executable arguments; repository code/browser run AFTER privilege drop.
  // Do not forward the caller's environment or production secrets through sudo.
  const child = spawnSync(
    '/usr/bin/sudo',
    [
      '-n',
      '--',
      '/usr/bin/unshare',
      '--net',
      '--mount',
      '--',
      process.execPath,
      path.join(__dirname, 'native-linux.cjs'),
    ],
    {
      cwd: root,
      env: { PATH: '/usr/sbin:/usr/bin:/sbin:/bin' },
      input: JSON.stringify(config),
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
      timeout: 15 * 60_000,
    },
  );
  if (child.stdout) process.stdout.write(child.stdout);
  if (child.stderr) process.stderr.write(child.stderr);
  if (child.error || child.status !== 0) throw new Error('FAIL_ISOLATION:NATIVE_RUN_FAILED');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
