import type { CallView } from '../../../types';
import { GroupInvitations } from '../groupInvitations';

const NOW = Date.parse('2026-01-01T10:00:00Z');
const invitation = (id: string, patch: Partial<CallView> = {}): CallView => ({
  id,
  groupId: 7,
  productId: 10,
  accountId: 20,
  callerId: 2,
  isGroup: true,
  members: [],
  participants: [{ userId: 2, joinId: 'two' }],
  owned: false,
  state: 'Connected',
  version: 1,
  createdAt: new Date(NOW).toISOString(),
  connectedAt: null,
  ...patch,
});

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(NOW);
});
afterEach(() => jest.useRealTimers());

test.each<[string, Partial<CallView>]>([
  ['started by this member', { callerId: 1 }],
  ['already joined', { participants: [{ userId: 1, joinId: 'one' }] }],
  ['dismissed on another tab', { invitationDismissed: true }],
  ['over', { state: 'Ended' }],
  ['expired', { invitationExpiresAt: new Date(NOW - 1).toISOString() }],
])('a call that is %s does not ring', (_reason, patch) => {
  expect(new GroupInvitations(1).pick([invitation('a', patch)], null)).toBeNull();
});

test('the ringing invitation is kept while it is open', () => {
  const [a, b] = [invitation('a'), invitation('b')];
  const invitations = new GroupInvitations(1);
  expect(invitations.pick([a, b], b)).toBe(b);
  invitations.dismiss(b);
  expect(invitations.pick([a, b], b)).toBe(a);
});

test('an unanswered invitation is dismissed at expiry, and ringing again shows it anew', () => {
  const invitations = new GroupInvitations(1);
  const missed = invitation('a');
  const expired = jest.fn();
  invitations.dismissAtExpiry(missed, expired);
  jest.advanceTimersByTime(44_999);
  expect(expired).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1);
  expect(expired).toHaveBeenCalledTimes(1);
  expect(invitations.pick([missed], null)).toBeNull();
  const rungAgain = invitation('a', { invitationExpiresAt: new Date(NOW + 90_000).toISOString() });
  expect(invitations.pick([rungAgain], null)).toBe(rungAgain);
});
