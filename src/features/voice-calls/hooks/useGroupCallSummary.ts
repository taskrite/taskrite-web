import { useEffect, useRef, useState } from 'react';
import { activeCall, type CallView } from '../types';

const SUMMARY_VISIBLE_MS = 15_000;

export interface GroupCallSummaryData {
  id: string;
  groupId: number;
  productId: number;
  seconds: number;
  people: number;
  ended: boolean;
}

/** Remembers the room while we are in it; when we leave (or it ends) without an error, returns what to summarize. */
export function useGroupCallSummary(
  call: CallView | null | undefined,
  calls: Record<number, CallView> | undefined,
  error: string | null | undefined,
) {
  const tracked = useRef<{
    id: string;
    groupId: number;
    productId: number;
    joinedAt: number;
    people: Set<number>;
  } | null>(null);
  const [summary, setSummary] = useState<GroupCallSummaryData | null>(null);
  const participantKey = call?.participants?.map(p => p.userId).join(',') ?? '';
  useEffect(() => {
    if (call) {
      if (tracked.current?.id !== call.id)
        tracked.current = {
          id: call.id,
          groupId: call.groupId,
          productId: call.productId,
          joinedAt: Date.now(),
          people: new Set(),
        };
      call.participants?.forEach(p => tracked.current!.people.add(p.userId));
      setSummary(null);
      return;
    }
    const last = tracked.current;
    tracked.current = null;
    if (!last || error) return;
    const room = calls?.[last.groupId];
    setSummary({
      id: last.id,
      groupId: last.groupId,
      productId: last.productId,
      seconds: Math.max(0, Math.floor((Date.now() - last.joinedAt) / 1000)),
      people: last.people.size,
      ended: !(room && room.id === last.id && activeCall(room)),
    });
  }, [call?.id, participantKey]); // eslint-disable-line react-hooks/exhaustive-deps -- keyed on the room and its membership only
  useEffect(() => {
    if (!summary) return;
    const timer = setTimeout(() => setSummary(null), SUMMARY_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [summary]);
  return { summary, dismiss: () => setSummary(null) };
}
