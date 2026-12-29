import { normalizeCalendarChangedPayload, shouldHandleCalendarChanged } from '../realtime';

describe('calendar realtime helpers', () => {
  it('normalizes changed payloads and scopes them by product', () => {
    const payload = normalizeCalendarChangedPayload({ ProductId: 12, EventId: 5, Action: 'deleted' });
    expect(payload).toEqual({ productId: 12, eventId: 5, action: 'deleted' });
    expect(shouldHandleCalendarChanged(payload, 12)).toBe(true);
    expect(shouldHandleCalendarChanged(payload, 13)).toBe(false);
  });
});
