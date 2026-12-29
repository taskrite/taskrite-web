'use strict';
const { origin } = require('../isolation/contract-v1.cjs');

// Test-only protocol for an inbox inside the existing native network sandbox.
// This module performs no I/O; Playwright supplies its sandboxed request adapter.
function inboxRequest(inboxUrl, email, challenge) {
  const base = origin(inboxUrl); // Literal loopback, explicit port; no remote mailbox/provider.
  if (typeof email !== 'string' || !email || typeof challenge !== 'string' || !challenge)
    throw new Error('Synthetic OTP fixture context required');
  return { url: new URL('/login-otp', base).toString(), data: { email, challenge } };
}
function parseOtpEnvelope(body, email, challenge, now = Date.now()) {
  if (
    !body ||
    body.email !== email ||
    body.challenge !== challenge ||
    typeof body.code !== 'string' ||
    !/^\d{6}$/.test(body.code) ||
    typeof body.expiresAt !== 'string' ||
    !body.expiresAt.endsWith('Z') ||
    !Number.isFinite(Date.parse(body.expiresAt)) ||
    Date.parse(body.expiresAt) <= now
  )
    throw new Error('Synthetic OTP fixture is missing, expired or mismatched');
  return body.code;
}
module.exports = { inboxRequest, parseOtpEnvelope };
