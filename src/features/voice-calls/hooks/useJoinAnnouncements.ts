import { useEffect, useRef, useState } from 'react';
import type { CallView } from '../types';
import { activeMembers } from '../utils/groupCallRoom';
import { useCallCopy } from './useCallCopy';

/** Live announcements for screen readers when people join or leave. */
export function useJoinAnnouncements(room: CallView | null | undefined) {
  const copy = useCallCopy();
  const [message, setMessage] = useState('');
  const previous = useRef<Map<number, string> | null>(null);
  const key = room
    ? activeMembers(room)
        .map(m => m.userId)
        .join(',')
    : '';
  useEffect(() => {
    if (!room) {
      previous.current = null;
      return;
    }
    const current = new Map(activeMembers(room).map(m => [m.userId, m.name] as const));
    const before = previous.current;
    previous.current = current;
    if (!before) return;
    const joined = [...current]
      .filter(([id]) => !before.has(id))
      .map(([, name]) => `${name} ${copy('katıldı', 'joined')}`);
    const left = [...before].filter(([id]) => !current.has(id)).map(([, name]) => `${name} ${copy('ayrıldı', 'left')}`);
    if (joined.length || left.length) setMessage([...joined, ...left].join('. '));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on membership: other room fields change every heartbeat
  }, [key, room?.id]); // keyed on membership: other room fields change every heartbeat
  return message;
}
