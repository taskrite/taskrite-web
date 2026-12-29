'use strict';
// Fixed privileged setup, invoked through sudo + unshare --net --mount.
// Never runs on a server, touches a firewall, joins a namespace, or opens a DB.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
let directory;
try {
  if (process.platform !== 'linux' || process.getuid() !== 0) throw new Error('ROOT_SETUP_REQUIRED');
  const c = JSON.parse(fs.readFileSync(0, 'utf8'));
  if (
    !Number.isInteger(c.uid) ||
    c.uid <= 0 ||
    !Number.isInteger(c.gid) ||
    c.gid < 0 ||
    ![c.node, c.root, c.home, c.artifact].every(value => typeof value === 'string' && path.isAbsolute(value)) ||
    !c.artifact.startsWith(c.root + path.sep)
  )
    throw new Error('INVALID_SETUP');
  const netns = fs.readlinkSync('/proc/self/ns/net');
  const hostNetns = fs.readlinkSync('/proc/1/ns/net');
  const mountns = fs.readlinkSync('/proc/self/ns/mnt');
  const hostMountns = fs.readlinkSync('/proc/1/ns/mnt');
  if (netns === hostNetns || mountns === hostMountns) throw new Error('PRIVATE_NAMESPACES_REQUIRED');
  // Hide host resolver/container-daemon sockets. A network namespace alone does
  // not isolate filesystem Unix sockets such as /run/systemd/resolve or docker.sock.
  for (const args of [
    ['--make-rprivate', '/'],
    ['-t', 'tmpfs', '-o', 'mode=755,nosuid,nodev,noexec', 'tmpfs', '/run'],
  ]) {
    if (spawnSync('/usr/bin/mount', args, { stdio: 'inherit' }).status !== 0)
      throw new Error('PRIVATE_RUNTIME_MOUNT_FAILED');
  }
  const ip = spawnSync('/usr/sbin/ip', ['link', 'set', 'lo', 'up'], { stdio: 'inherit' });
  if (ip.status !== 0) throw new Error('LOOPBACK_SETUP_FAILED');
  directory = path.join('/run', 'taskrite-smoke-' + crypto.randomBytes(16).toString('hex'));
  fs.mkdirSync(directory, { mode: 0o755 });
  const file = path.join(directory, 'admission.json');
  fs.writeFileSync(
    file,
    JSON.stringify({
      version: 'TaskRiteNativeNetwork/V1',
      netns,
      hostNetns,
      mountns,
      hostMountns,
      uid: c.uid,
      expires: Date.now() + 20 * 60_000,
    }),
    { flag: 'wx', mode: 0o644 },
  );
  const env = {
    PATH: '/usr/sbin:/usr/bin:/sbin:/bin',
    HOME: c.home,
    LANG: 'C.UTF-8',
    TASKRITE_NATIVE_ADMISSION: file,
    REACT_APP_API_BASE_URL: c.apiUrl,
    REACT_APP_DEPLOYMENT_MODE: c.deploymentMode,
    TASKRITE_SMOKE_ARTIFACT: c.artifact,
  };
  if (c.browsers) env.PLAYWRIGHT_BROWSERS_PATH = c.browsers;
  if (c.performance === true) env.TASKRITE_PERFORMANCE = '1';
  const child = spawnSync(
    '/usr/bin/setpriv',
    [
      `--reuid=${c.uid}`,
      `--regid=${c.gid}`,
      '--clear-groups',
      '--inh-caps=-all',
      '--ambient-caps=-all',
      '--bounding-set=-all',
      '--no-new-privs',
      '--',
      c.node,
      path.join(__dirname, 'native-smoke.cjs'),
    ],
    { cwd: c.root, env, stdio: 'inherit', timeout: 12 * 60_000 },
  );
  if (child.error || child.status !== 0) throw new Error('NATIVE_SMOKE_FAILED');
} catch (error) {
  console.error('FAIL_ISOLATION:' + error.message);
  process.exitCode = 1;
} finally {
  if (directory) fs.rmSync(directory, { recursive: true });
}
