import React, { useEffect, useState } from 'react';
import UserAvatar from '@/components/ui/UserAvatar';
import { useTheme } from '@/context/ThemeContext';
import { useGroupVoiceCall } from '../context/voiceCallContexts';
import { useCallCopy } from '../hooks/useCallCopy';
import type { CallMember, CallView } from '../types';
import { activeMembers, invitedMembers } from '../utils/groupCallRoom';
import { POOR_ROUND_TRIP_MS } from './ConnectionQuality';
import { MicrophoneStatus } from './MicrophoneStatus';

/** The server allows one ring per person in this time. */
const RING_COOLDOWN_MS = 15_000;

/** Rings a member who has not joined. */
export function RingAgainButton({ member }: { member: CallMember }) {
  const { manager, state } = useGroupVoiceCall();
  const copy = useCallCopy();
  const [rung, setRung] = useState(false);
  useEffect(() => {
    if (!rung) return;
    const timer = setTimeout(() => setRung(false), RING_COOLDOWN_MS);
    return () => clearTimeout(timer);
  }, [rung]);
  if (!manager?.ring) return null;
  return (
    <button
      type="button"
      className="tr-call-ring-again"
      disabled={rung || !state?.online}
      aria-label={`${member.name} · ${copy('Tekrar çağır', 'Ring again')}`}
      onClick={() => {
        setRung(true);
        void manager.ring(member.userId);
      }}
    >
      {rung ? copy('Çağrıldı', 'Ringing') : copy('Tekrar çağır', 'Ring again')}
    </button>
  );
}

type MemberTone = 'pending' | 'hand' | 'poor' | 'presenting' | undefined;

/** The one thing worth saying about a joined member, most urgent first. */
function useMemberStatus() {
  const { manager, state } = useGroupVoiceCall();
  const copy = useCallCopy();
  return (userId: number): { tone: MemberTone; text: string } => {
    const self = userId === manager?.userId;
    const remote = state?.video?.find(v => v.userId === userId);
    if (!(self ? state?.online : state?.connected.includes(userId)))
      return { tone: 'pending', text: copy('Bağlanıyor…', 'Connecting…') };
    if (self ? state?.handRaised : remote?.handRaised)
      return { tone: 'hand', text: `✋ ${copy('El kaldırdı', 'Hand raised')}` };
    const rtt = self ? undefined : state?.roundTrip?.[userId];
    if (rtt != null && rtt >= POOR_ROUND_TRIP_MS)
      return { tone: 'poor', text: `${copy('Zayıf bağlantı', 'Poor connection')} · ${rtt} ms` };
    if (self ? state?.localScreen : remote?.sharing) return { tone: 'presenting', text: copy('Sunuyor', 'Presenting') };
    const camera = self ? state?.localCamera : remote?.cameraEnabled;
    return { tone: undefined, text: camera ? copy('Kamera açık', 'Camera on') : copy('Bağlı', 'Connected') };
  };
}

export function ParticipantsPanel({ room }: { room: CallView }) {
  const { manager, state } = useGroupVoiceCall();
  const { theme } = useTheme();
  const copy = useCallCopy();
  const memberStatus = useMemberStatus();
  if (!manager || !state) return null;
  const joined = activeMembers(room);
  const invited = invitedMembers(room, manager.userId);
  return (
    <aside className="tr-call-people" aria-label={copy('Katılımcılar', 'Participants')}>
      <h3>
        {copy('Görüşmede', 'In the call')} <span>{joined.length}</span>
      </h3>
      <ul>
        {joined.map(member => {
          const self = member.userId === manager.userId;
          const muted = self ? state.muted : state.video?.find(v => v.userId === member.userId)?.muted;
          const status = memberStatus(member.userId);
          return (
            <li key={member.userId}>
              <UserAvatar
                displayName={member.name}
                profileImageUrl={member.avatarUrl}
                size="sm"
                isDark={theme === 'dark'}
              />
              <span className="tr-call-people-name">
                {member.name}
                {self && <em>{copy('Siz', 'You')}</em>}
              </span>
              <span className="tr-call-people-state" data-tone={status.tone}>
                {status.text}
              </span>
              {muted && <MicrophoneStatus muted name={member.name} />}
            </li>
          );
        })}
      </ul>
      {invited.length > 0 && (
        <>
          <h3>
            {copy('Henüz katılmadı', 'Not joined yet')} <span>{invited.length}</span>
          </h3>
          <ul className="is-invited">
            {invited.map(member => (
              <li key={member.userId}>
                <UserAvatar
                  displayName={member.name}
                  profileImageUrl={member.avatarUrl}
                  size="sm"
                  isDark={theme === 'dark'}
                />
                <span className="tr-call-people-name">{member.name}</span>
                <span className="tr-call-people-state">
                  {copy('Sohbetteki bandan katılabilir', 'Can join from the chat banner')}
                </span>
                <RingAgainButton member={member} />
              </li>
            ))}
          </ul>
        </>
      )}
    </aside>
  );
}
