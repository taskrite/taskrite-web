import React from 'react';
import GroupsOutlined from '@/components/icons/material/GroupsOutlined';
import OpenInFullRounded from '@/components/icons/material/OpenInFullRounded';
import UserAvatar from '@/components/ui/UserAvatar';
import { useTheme } from '@/context/ThemeContext';
import { useGroupVoiceCall } from '../context/voiceCallContexts';
import { useCallConversationName } from '../hooks/groupCallHooks';
import { useCallCopy } from '../hooks/useCallCopy';
import { useCallDuration } from '../hooks/useCallDuration';
import { useOpenCallPage } from '../hooks/useOpenCallPage';
import type { CallMember, CallView } from '../types';
import { activeMembers } from '../utils/groupCallRoom';
import { MicrophoneStatus } from './MicrophoneStatus';

/** Waiting / connected / reconnecting, shared by every group call surface. */
function useRoomStatus(room: CallView) {
  const { state } = useGroupVoiceCall();
  const copy = useCallCopy();
  const members = activeMembers(room);
  const joined = state?.call?.id === room.id;
  const connected = !joined || Boolean(state?.online && state.connected.length);
  if (joined && !state?.online)
    return { text: copy('Yeniden bağlanıyor…', 'Reconnecting…'), tone: 'danger' as const, connected: false };
  if (members.length === 1)
    return { text: copy('Katılımcılar bekleniyor', 'Waiting for others'), tone: 'warning' as const, connected: false };
  if (connected)
    return { text: copy('Görüşme devam ediyor', 'Call in progress'), tone: 'success' as const, connected: true };
  return { text: copy('Bağlanıyor…', 'Connecting…'), tone: 'info' as const, connected: false };
}

function useRoomTitle(room: CallView) {
  const { manager } = useGroupVoiceCall();
  const copy = useCallCopy();
  const name = useCallConversationName(room.productId, room.groupId, manager?.userId);
  return name || copy('Grup görüşmesi', 'Group call');
}

export function GroupCallIdentity({ room, pill = false }: { room: CallView; pill?: boolean }) {
  const copy = useCallCopy();
  const duration = useCallDuration(room.connectedAt);
  const members = activeMembers(room);
  const status = useRoomStatus(room);
  const title = useRoomTitle(room);
  return (
    <div className="tr-call-person tr-group-call-person">
      <span className="tr-group-call-avatar" aria-hidden="true">
        <GroupsOutlined />
      </span>
      <div className="tr-call-identity">
        <div className="tr-group-call-title">
          <strong title={title}>{title}</strong>
          <span className="tr-group-call-count">
            {members.length} {copy('kişi', members.length === 1 ? 'participant' : 'participants')}
          </span>
        </div>
        <div className="tr-call-meta">
          {pill ? (
            <span className="tr-status-pill" data-tone={status.tone} role="status">
              {status.text}
            </span>
          ) : (
            <>
              <span className={`tr-call-dot ${status.connected && members.length > 1 ? 'connected' : ''}`} />
              <span role="status">{status.text}</span>
            </>
          )}
          <time className="tr-call-duration" aria-label={copy('Görüşme süresi', 'Call duration')}>
            {duration}
          </time>
        </div>
      </div>
    </div>
  );
}

export function GroupMediaStatus({ showRemoteMicrophones = false }: { showRemoteMicrophones?: boolean }) {
  const { state } = useGroupVoiceCall();
  const copy = useCallCopy();
  if (!state) return null;
  const sharing = state.localScreen || state.video?.some(v => v.sharing);
  return (
    <div className="tr-call-media-status">
      <span>{state.muted ? copy('Mikrofon kapalı', 'Microphone muted') : copy('Ses açık', 'Audio on')}</span>
      <span>{state.localCamera ? copy('Kamera açık', 'Camera on') : copy('Kamera kapalı', 'Camera off')}</span>
      {sharing && <span className="is-sharing">{copy('Ekran paylaşımı aktif', 'Screen sharing active')}</span>}
      {showRemoteMicrophones &&
        state.video
          ?.filter(v => v.muted)
          .map(v => (
            <MicrophoneStatus key={v.userId} muted name={state.call?.members.find(m => m.userId === v.userId)?.name} />
          ))}
    </div>
  );
}

export function OpenGroupCall({ room }: { room: CallView }) {
  const openCallPage = useOpenCallPage();
  const copy = useCallCopy();
  return (
    <button type="button" className="tr-call-open" onClick={() => openCallPage(room.id)}>
      <OpenInFullRounded fontSize="small" />
      {copy('Görüşmeyi aç', 'Open call')}
    </button>
  );
}

export function AvatarStack({ members, limit = 4 }: { members: CallMember[]; limit?: number }) {
  const { theme } = useTheme();
  return (
    <div className="tr-group-call-avatar-stack" aria-hidden="true">
      {members.slice(0, limit).map(m => (
        <UserAvatar
          key={m.userId}
          displayName={m.name}
          profileImageUrl={m.avatarUrl}
          size="sm"
          isDark={theme === 'dark'}
        />
      ))}
      {members.length > limit && <span>+{members.length - limit}</span>}
    </div>
  );
}
