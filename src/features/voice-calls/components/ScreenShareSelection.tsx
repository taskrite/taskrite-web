import React from 'react';
import type { CallSnapshot } from '../types';
import { useCallCopy } from '../hooks/useCallCopy';

type ScreenSource = 'local' | 'remote';

/** Presentation choice only: never replaces/stops tracks or changes signaling. */
export function useScreenShareSelection(state: CallSnapshot | null | undefined) {
  const callId = state?.call?.id,
    local = Boolean(state?.sharing),
    remote = Boolean(state?.remoteSharing);
  const [choice, setChoice] = React.useState<{ callId: string | undefined; source: ScreenSource | null }>({
    callId,
    source: null,
  });
  const available = (source: ScreenSource | null) =>
    source === 'local' ? local : source === 'remote' ? remote : false;
  const source =
    choice.callId === callId && available(choice.source) ? choice.source : remote ? 'remote' : local ? 'local' : null;
  React.useEffect(() => {
    setChoice(previous => (previous.callId === callId && previous.source === source ? previous : { callId, source }));
  }, [callId, source]);
  return {
    source,
    stream:
      source === 'local' ? (state?.localScreen ?? null) : source === 'remote' ? (state?.remoteVideo ?? null) : null,
    select: (next: ScreenSource) => {
      if (available(next)) setChoice({ callId, source: next });
    },
    both: local && remote,
  };
}

export function ScreenShareSwitcher({
  source,
  onSelect,
  remoteName,
}: {
  source: ScreenSource | null;
  onSelect: (source: ScreenSource) => void;
  remoteName: string;
}) {
  const copy = useCallCopy();
  const local = copy('Ekranınız', 'Your screen'),
    remote = `${remoteName} · ${copy('Ekran', 'Screen')}`;
  return (
    <nav className="tr-call-share-switcher" aria-label={copy('Ekran paylaşımları', 'Screen shares')}>
      <button type="button" aria-pressed={source === 'local'} title={local} onClick={() => onSelect('local')}>
        <span>{local}</span>
      </button>
      <button type="button" aria-pressed={source === 'remote'} title={remote} onClick={() => onSelect('remote')}>
        <span>{remote}</span>
      </button>
    </nav>
  );
}
