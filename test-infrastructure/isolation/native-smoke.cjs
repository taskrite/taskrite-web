'use strict';
const admission = require('./native-admission.cjs').verify();
const assert = require('node:assert/strict');
const net = require('node:net');
const dgram = require('node:dgram');
const dns = require('node:dns').promises;
async function negativeProbes() {
  // Documentation-only IP: no production host/address is contacted. A missing
  // route is asserted, rather than treating a timeout or refused connection as isolation.
  await new Promise((resolve, reject) => {
    const socket = net.connect({ host: '192.0.2.1', port: 443 });
    socket.setTimeout(1500, () => {
      socket.destroy();
      reject(new Error('TCP_PROBE_TIMED_OUT'));
    });
    socket.once('connect', () => {
      socket.destroy();
      reject(new Error('EXTERNAL_TCP_ALLOWED'));
    });
    socket.once('error', error => {
      try {
        assert.equal(error.code, 'ENETUNREACH');
        resolve();
      } catch (e) {
        reject(e);
      }
    });
  });
  await new Promise((resolve, reject) => {
    const socket = dgram.createSocket('udp4');
    socket.send(Buffer.from('isolation'), 53, '192.0.2.1', error => {
      socket.close();
      try {
        assert.equal(error?.code, 'ENETUNREACH');
        resolve();
      } catch (e) {
        reject(e);
      }
    });
  });
  dns.setServers(['192.0.2.1']);
  await assert.rejects(dns.resolve4('isolation.invalid'));
  return { tcp: 'ENETUNREACH', udp: 'ENETUNREACH', dns: 'DENIED' };
}
(async () => {
  const probes = await negativeProbes();
  console.log(JSON.stringify({ nativeIsolation: admission, negativeProbes: probes }));
  await require('../../release/artifact-smoke.cjs').verifyArtifact(process.env.TASKRITE_SMOKE_ARTIFACT);
  if (process.env.TASKRITE_PERFORMANCE === '1') {
    await require('../performance/browser.cjs').run(process.env.TASKRITE_SMOKE_ARTIFACT);
  }
})().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
