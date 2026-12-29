import { availabilityMessage, callErrorMessage, readAvailability, safeCallError } from '../callAvailability';
test('unverified, legacy and inconsistent availability never enable calls', () => {
  expect(readAvailability(true)).toBeNull();
  expect(readAvailability({ enabled: true, status: 'Blocked', reason: 'quota_exceeded', version: 1 })).toBeNull();
  expect(
    readAvailability({ enabled: false, status: 'TelemetryUnavailable', reason: 'telemetry_unavailable', version: 2 })
      ?.enabled,
  ).toBe(false);
});

test('call presentation keeps actionable permission errors and rejects an unknown diagnostic in both locales', () => {
  expect(callErrorMessage('Kamera izni verilmedi. Sesli görüşme devam ediyor.', true)).toBe(
    'Camera access was denied. The voice call is still active.',
  );
  expect(callErrorMessage('TURN bağlantısı yeniden kurulamadı.', false)).toBe(
    'Görüşme bağlantısı yeniden kurulamadı. Yeniden aramayı deneyin.',
  );
  expect(callErrorMessage('fixture diagnostic', true)).toBe('Could not complete the call action. Please try again.');
  expect(callErrorMessage(availabilityMessage('quota_exceeded'), true)).toBe(
    availabilityMessage('quota_exceeded', true),
  );
});
test('quota, manual shutdown and telemetry have distinct messages without raw provider details', () => {
  expect(
    new Set(['quota_exceeded', 'manually_disabled', 'telemetry_unavailable'].map(r => availabilityMessage(r))).size,
  ).toBe(3);
  expect(safeCallError(new Error('CALL_UNAVAILABLE:quota_exceeded private-token'), 'Unavailable')).toMatch(/kotası/);
  expect(safeCallError(new Error('SDP private-secret provider-stack'), 'Unavailable')).toBe('Unavailable');
});
