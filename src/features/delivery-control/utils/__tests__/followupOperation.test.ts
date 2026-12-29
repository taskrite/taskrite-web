import { FollowupApiError } from '../../api/deliveryControlApi';
import { createOperationId, followupErrorKey } from '../followupOperation';

it('creates a version 4 UUID from random bytes', () => {
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { getRandomValues: (bytes: Uint8Array) => bytes.map((_, index) => index).fill(0xff, 6, 10) },
  });
  expect(createOperationId()).toBe('00010203-0405-4fff-bfff-0a0b0c0d0e0f');
});

it('explains known failures and falls back for the rest', () => {
  expect(followupErrorKey(new FollowupApiError(409, 'update_already_requested'))).toBe(
    'deliveryWorkspace.updateAlreadyRequested',
  );
  expect(followupErrorKey(new FollowupApiError(429, 'anything'))).toBe('deliveryWorkspace.followupCooldown');
  expect(followupErrorKey(new FollowupApiError(500, 'unknown'))).toBe('deliveryWorkspace.followupError');
  expect(followupErrorKey(new Error('offline'))).toBe('deliveryWorkspace.followupError');
});
