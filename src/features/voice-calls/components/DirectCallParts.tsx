import React from 'react';
import OpenInFullRounded from '@/components/icons/material/OpenInFullRounded';
import UserAvatar from '@/components/ui/UserAvatar';
import { useTheme } from '@/context/ThemeContext';
import { useVoiceCall } from '../context/voiceCallContexts';
import { useCallCopy } from '../hooks/useCallCopy';
import { useCallDuration } from '../hooks/useCallDuration';
import { useOpenCallPage } from '../hooks/useOpenCallPage';
import { MicrophoneStatus } from './MicrophoneStatus';

export function CallIdentity() {
  const { manager, state } = useVoiceCall();
  const { theme } = useTheme();
  const copy = useCallCopy();
  const duration = useCallDuration(state?.call?.connectedAt);
  if (!manager || !state?.call) return null;
  const member = state.call.members.find(m => m.userId !== manager.userId)!;
  const statusText = () => {
    if (state.connection === 'recovering') return copy('Yeniden bağlanıyor…', 'Reconnecting…');
    if (state.connection === 'connected') return copy('Bağlandı', 'Connected');
    return state.call?.state === 'Ringing' ? copy('Aranıyor…', 'Calling…') : copy('Bağlanıyor…', 'Connecting…');
  };
  return (
    <div className="tr-call-person">
      <UserAvatar displayName={member.name} profileImageUrl={member.avatarUrl} size="md" isDark={theme === 'dark'} />
      <div className="tr-call-identity">
        <div className="tr-call-identity-title">
          <strong>{member.name}</strong>
          <MicrophoneStatus muted={Boolean(state.remoteMuted)} name={member.name} />
        </div>
        <div className="tr-call-meta">
          <span className={`tr-call-dot ${state.connection === 'connected' ? 'connected' : ''}`} />
          <span role="status">{statusText()}</span>
          <time className="tr-call-duration" aria-label={copy('Görüşme süresi', 'Call duration')}>
            {duration}
          </time>
        </div>
      </div>
    </div>
  );
}

export function MediaStatus() {
  const { state } = useVoiceCall();
  const copy = useCallCopy();
  if (!state) return null;
  return (
    <div className="tr-call-media-status">
      <span>{state.muted ? copy('Mikrofon kapalı', 'Microphone muted') : copy('Ses açık', 'Audio on')}</span>
      <span>{state.cameraEnabled ? copy('Kamera açık', 'Camera on') : copy('Kamera kapalı', 'Camera off')}</span>
      {(state.sharing || state.remoteSharing) && (
        <span className="is-sharing">{copy('Ekran paylaşımı aktif', 'Screen sharing active')}</span>
      )}
    </div>
  );
}

export function OpenCall({ iconOnly = false }: { iconOnly?: boolean }) {
  const { state } = useVoiceCall();
  const openCallPage = useOpenCallPage();
  const copy = useCallCopy();
  if (!state?.call) return null;
  return (
    <button
      type="button"
      className="tr-call-open"
      aria-label={copy('Görüşmeyi aç', 'Open call')}
      onClick={() => openCallPage(state.call!.id)}
    >
      <OpenInFullRounded fontSize="small" />
      {!iconOnly && copy('Görüşmeyi aç', 'Open call')}
    </button>
  );
}
