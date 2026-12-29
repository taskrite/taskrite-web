'use strict';
// An environment flag is never an admission. Verify a root-owned grant against
// the kernel namespace and dropped privileges before importing any native host.
const fs = require('node:fs');
const path = require('node:path');
function blocked() {
  const error = new Error('BLOCKED_ENVIRONMENT:NATIVE_EGRESS_SANDBOX_UNAVAILABLE');
  error.code = 'BLOCKED_ENVIRONMENT';
  throw error;
}
function verify() {
  try {
    if (process.platform !== 'linux' || process.getuid() === 0) blocked();
    const file = process.env.TASKRITE_NATIVE_ADMISSION;
    if (!/^\/run\/taskrite-smoke-[a-f0-9]{32}\/admission.json$/.test(file || '')) blocked();
    for (const target of ['/run', path.dirname(file), file]) {
      const stat = fs.lstatSync(target);
      if (stat.isSymbolicLink() || stat.uid !== 0 || stat.mode & 0o022) blocked();
    }
    const grant = JSON.parse(fs.readFileSync(file, 'utf8'));
    const netns = fs.readlinkSync('/proc/self/ns/net');
    const mountns = fs.readlinkSync('/proc/self/ns/mnt');
    const status = fs.readFileSync('/proc/self/status', 'utf8');
    if (
      grant.version !== 'TaskRiteNativeNetwork/V1' ||
      grant.uid !== process.getuid() ||
      grant.netns !== netns ||
      grant.netns === grant.hostNetns ||
      !/^net:\[\d+\]$/.test(grant.hostNetns) ||
      grant.mountns !== mountns ||
      grant.mountns === grant.hostMountns ||
      !/^mnt:\[\d+\]$/.test(grant.hostMountns) ||
      grant.expires < Date.now() ||
      grant.expires > Date.now() + 30 * 60_000 ||
      !/^NoNewPrivs:\s+1$/m.test(status)
    )
      blocked();
    for (const name of ['CapInh', 'CapPrm', 'CapEff', 'CapBnd', 'CapAmb']) {
      if (!new RegExp(`^${name}:\\s+0+$`, 'm').test(status)) blocked();
    }
    const interfaces = fs
      .readFileSync('/proc/net/dev', 'utf8')
      .trim()
      .split('\n')
      .slice(2)
      .map(line => line.split(':')[0].trim());
    if (interfaces.length !== 1 || interfaces[0] !== 'lo') blocked();
    for (const line of fs.readFileSync('/proc/net/route', 'utf8').trim().split('\n').slice(1)) {
      if (line.split(/\s+/)[0] !== 'lo') blocked();
    }
    for (const line of fs.readFileSync('/proc/net/ipv6_route', 'utf8').trim().split('\n').filter(Boolean)) {
      if (line.trim().split(/\s+/).at(-1) !== 'lo') blocked();
    }
    return { version: grant.version, netns, mountns, uid: grant.uid, interfaces, noNewPrivileges: true };
  } catch {
    blocked();
  }
}
module.exports = { verify, blocked };
