'use strict';
const assert = require('node:assert/strict');
const { inboxRequest, parseOtpEnvelope } = require('./otp-inbox.cjs');
const tests = [];
function test(name, fn) {
  fn();
  tests.push({ name, status: 'PASS' });
}
const now = Date.parse('2026-11-11T00:00:00Z');
const body = {
  email: 'synthetic@fixture.invalid',
  challenge: 'synthetic-challenge',
  code: '123456',
  expiresAt: '2026-11-11T00:05:00Z',
};
test('inbox URL remains in literal isolated loopback', () => {
  const request = inboxRequest('http://127.0.0.1:4010', body.email, body.challenge);
  const url = new URL(request.url);
  assert.equal(url.origin, 'http://127.0.0.1:4010');
  assert.equal(url.pathname, '/login-otp');
  assert.equal(url.search, '');
  assert.deepEqual(request.data, { email: body.email, challenge: body.challenge });
});
for (const url of [
  'https://api.example.com',
  'http://localhost:4010',
  'http://127.1:4010',
  'http://127.0.0.1',
  'http://user:pass@127.0.0.1:4010',
])
  test('remote or ambiguous inbox URL is denied: ' + url.replace(/user:pass@/, ''), () =>
    assert.throws(() => inboxRequest(url, body.email, body.challenge)),
  );
test('current challenge accepts the actual fixture code', () =>
  assert.equal(parseOtpEnvelope(body, body.email, body.challenge, now), '123456'));
for (const [name, change] of [
  ['wrong-tenant-mailbox', { email: 'foreign@fixture.invalid' }],
  ['stale-challenge', { challenge: 'older-challenge' }],
  ['expired', { expiresAt: '2026-11-11T00:00:00Z' }],
  ['timezone-free', { expiresAt: '2026-11-11T00:05:00' }],
  ['invalid-code', { code: '12345x' }],
])
  test('OTP denies ' + name + ' without disclosing credentials', () =>
    assert.throws(
      () => parseOtpEnvelope({ ...body, ...change }, body.email, body.challenge, now),
      e => e.message === 'Synthetic OTP fixture is missing, expired or mismatched',
    ),
  );
console.log(
  JSON.stringify({
    status: 'PASS',
    kind: 'offline-helper-contract-not-browser-acceptance',
    cases: tests.length,
    tests,
  }),
);
