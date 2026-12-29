import React from 'react';
import { useCallCopy } from '../hooks/useCallCopy';

export type ConnectionPhase = 'connecting' | 'connected' | 'recovering';
/** Above this round trip a participant is flagged as having a poor connection. */
export const POOR_ROUND_TRIP_MS = 300;

/** Header badge for call pages: connection phase plus the measured round trip. */
export function ConnectionQuality({ phase, rtt }: { phase: ConnectionPhase; rtt: number | null | undefined }) {
  const copy = useCallCopy();
  const badge =
    phase === 'recovering'
      ? { tone: 'warning', text: copy('Yeniden bağlanıyor…', 'Reconnecting…') }
      : phase !== 'connected'
        ? { tone: 'info', text: copy('Bağlanıyor…', 'Connecting…') }
        : rtt == null || rtt < 150
          ? { tone: 'success', text: copy('Bağlantı iyi', 'Good connection') }
          : rtt < POOR_ROUND_TRIP_MS
            ? { tone: 'warning', text: copy('Bağlantı orta', 'Fair connection') }
            : { tone: 'danger', text: copy('Bağlantı zayıf', 'Poor connection') };
  return (
    <span className="tr-call-connection" data-tone={badge.tone} role="status">
      <span className="tr-call-connection-dot" aria-hidden="true" />
      {badge.text}
      {phase === 'connected' && rtt != null && <span className="tr-call-connection-rtt"> · {rtt} ms</span>}
    </span>
  );
}
