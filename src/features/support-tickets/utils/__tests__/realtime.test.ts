import { normalizeSupportTicketChangedPayload, shouldHandleSupportTicketChanged } from '../realtime';

test('opaque product invalidation carries no ticket identity and still triggers authorized reconciliation', () => {
  const payload = normalizeSupportTicketChangedPayload({ productId: 3 });
  expect(payload).toEqual({ productId: 3, ticketId: null, action: 'updated' });
  expect(shouldHandleSupportTicketChanged(payload, 3)).toBe(true);
  expect(shouldHandleSupportTicketChanged(payload, 4)).toBe(false);
});

describe('support ticket realtime helpers', () => {
  it('normalizes changed payloads and ignores other products', () => {
    const payload = normalizeSupportTicketChangedPayload({ productId: 3, ticketId: 99, action: 'response-added' });
    expect(payload).toEqual({ productId: 3, ticketId: 99, action: 'response-added' });
    expect(shouldHandleSupportTicketChanged(payload, 3)).toBe(true);
    expect(shouldHandleSupportTicketChanged(payload, 4)).toBe(false);
  });
});
