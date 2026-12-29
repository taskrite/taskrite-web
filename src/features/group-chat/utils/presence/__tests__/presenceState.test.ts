import { applyPresenceEvent, reconcilePresenceSnapshot } from '../presenceState';

describe('chat presence ordering', () => {
  it('keeps an event newer than a snapshot and rejects stale duplicates', () => {
    const state = reconcilePresenceSnapshot(
      4,
      [{ username: 'ada', isOnline: false }],
      [
        { username: 'ada', isOnline: true, revision: 6 },
        { username: 'ada', isOnline: false, revision: 5 },
      ],
    );
    expect(state.onlineUsers.has('ada')).toBe(true);
    expect(applyPresenceEvent(state, { username: 'ada', isOnline: false, revision: 5 })).toBe(state);
  });

  it('accepts older global revisions for different users when events arrive out of order', () => {
    const state = reconcilePresenceSnapshot(
      4,
      [
        { username: 'ada', isOnline: false },
        { username: 'berk', isOnline: false },
      ],
      [],
    );
    const afterBerk = applyPresenceEvent(state, { username: 'berk', isOnline: true, revision: 8 });
    const afterAda = applyPresenceEvent(afterBerk, { username: 'ada', isOnline: true, revision: 7 });
    expect(afterAda.onlineUsers.has('berk')).toBe(true);
    expect(afterAda.onlineUsers.has('ada')).toBe(true);
    expect(afterAda.revision).toBe(8);
  });

  it('preserves availability statuses through snapshot and ordered events', () => {
    const state = reconcilePresenceSnapshot(
      10,
      [{ username: 'ada', isOnline: true, status: 'Busy' }],
      [
        { username: 'ada', isOnline: true, status: 'InCall', revision: 12 },
        { username: 'ada', isOnline: true, status: 'Away', revision: 11 },
      ],
    );
    expect(state.statuses.get('ada')).toBe('inCall');
    const restored = applyPresenceEvent(state, { username: 'ada', isOnline: true, status: 'Busy', revision: 13 });
    expect(restored.statuses.get('ada')).toBe('busy');
  });
});
