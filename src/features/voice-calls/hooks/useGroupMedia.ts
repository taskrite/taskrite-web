import { useEffect, useState } from 'react';
import { useGroupVoiceCall } from '../context/voiceCallContexts';
import { useSpeakingParticipants } from './groupCallHooks';
import { useCallCopy } from './useCallCopy';

export function useGroupScreens() {
  const { manager, state } = useGroupVoiceCall();
  const copy = useCallCopy();
  const screens = [
    ...(state?.localScreen
      ? [{ userId: manager?.userId ?? 0, stream: state.localScreen, label: copy('Ekranınız', 'Your screen') }]
      : []),
    ...(state?.video ?? [])
      .filter(v => v.sharing)
      .map(v => ({
        userId: v.userId,
        stream: v.screen,
        label: state?.call?.members.find(m => m.userId === v.userId)?.name ?? copy('Katılımcı', 'Participant'),
      })),
  ];
  const [preferred, setPreferred] = useState<number | null>(null);
  const preferredAvailable = screens.some(s => s.userId === preferred);
  const fallback = screens[0]?.userId ?? null;
  useEffect(() => {
    if (!preferredAvailable) setPreferred(fallback);
  }, [preferredAvailable, fallback]);
  // A disappearing source falls back immediately; other shares never stop when the view switches.
  const selected = screens.find(s => s.userId === preferred) ?? screens[0];
  return { screens, selected, select: setPreferred };
}

/** Speaking state for every joined member, from the audio already being played (and the own microphone). */
export function useRoomSpeaking() {
  const { manager, state } = useGroupVoiceCall();
  const sources = [
    ...(state?.audio ?? []).map(entry => ({ id: entry.userId, stream: entry.stream })),
    ...(manager && state?.localMicrophone && !state.muted
      ? [{ id: manager.userId, stream: state.localMicrophone }]
      : []),
  ];
  return useSpeakingParticipants(sources);
}
