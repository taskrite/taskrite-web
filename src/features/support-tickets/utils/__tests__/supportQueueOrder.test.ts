import { isTypingTarget, queueNeighbours, rememberQueueOrder, shouldHoldRealtimeChange } from '../supportQueueOrder';

beforeEach(() => sessionStorage.clear());

test('detail navigation follows the order of the list the user came from', () => {
  rememberQueueOrder('7:3', '?queue=unassigned', [40, 41, 42]);
  expect(queueNeighbours('7:3', '?queue=unassigned', 41)).toEqual({ index: 1, total: 3, previous: 40, next: 42 });
  expect(queueNeighbours('7:3', '?queue=unassigned', 40)).toEqual(
    expect.objectContaining({ previous: null, next: 41 }),
  );
  expect(queueNeighbours('7:3', '?queue=unassigned', 99)).toBeNull();
  expect(queueNeighbours('7:3', '', 41)).toBeNull();
  expect(queueNeighbours('8:3', '?queue=unassigned', 41)).toBeNull();
});

test('ignores corrupt stored order', () => {
  sessionStorage.setItem('taskrite:support-order:7:3:', '{"oops":1}');
  expect(queueNeighbours('7:3', '', 1)).toBeNull();
});

test('realtime changes are held back only where rows would move under the reader', () => {
  const base = {
    isDetail: false,
    action: 'updated',
    ticketId: 9,
    visibleIds: [1, 2],
    msSinceOwnCreate: 60_000,
    graceMs: 15_000,
  };
  expect(shouldHoldRealtimeChange(base)).toBe(true);
  expect(shouldHoldRealtimeChange({ ...base, action: 'created' })).toBe(true);
  expect(shouldHoldRealtimeChange({ ...base, ticketId: 2 })).toBe(false);
  expect(shouldHoldRealtimeChange({ ...base, action: 'deleted' })).toBe(false);
  expect(shouldHoldRealtimeChange({ ...base, isDetail: true })).toBe(false);
  expect(shouldHoldRealtimeChange({ ...base, visibleIds: [] })).toBe(false);
  expect(shouldHoldRealtimeChange({ ...base, action: 'created', msSinceOwnCreate: 2_000 })).toBe(false);
});

test('shortcuts stay out of text fields', () => {
  const input = document.createElement('input');
  const link = document.createElement('a');
  expect(isTypingTarget(input)).toBe(true);
  expect(isTypingTarget(link)).toBe(false);
  expect(isTypingTarget(null)).toBe(false);
});
