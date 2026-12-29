import React from 'react';
import FullscreenRounded from '@/components/icons/material/FullscreenRounded';
import SwapHorizRounded from '@/components/icons/material/SwapHorizRounded';
import UserAvatar from '@/components/ui/UserAvatar';
import { useTheme } from '@/context/ThemeContext';
import { useVoiceCall } from '../context/voiceCallContexts';
import { CallMedia } from './CallMedia';
import { useCallCopy } from '../hooks/useCallCopy';
import { ScreenShareSwitcher, useScreenShareSelection } from './ScreenShareSelection';
import { MicrophoneStatus } from './MicrophoneStatus';

export function CallStage() {
  const { manager, state } = useVoiceCall();
  const { theme } = useTheme();
  const copy = useCallCopy();
  const stage = React.useRef<HTMLDivElement>(null);
  const [corner, setCorner] = React.useState(0);
  const [fullscreenError, setFullscreenError] = React.useState(false);
  const screenSelection = useScreenShareSelection(state);
  if (!manager || !state?.call) return null;
  const member = state.call.members.find(m => m.userId !== manager.userId)!;
  const screenMode = state.remoteSharing || state.sharing;
  const main = screenMode ? screenSelection.stream : state.remoteCameraEnabled ? state.remoteCamera : null;
  const label = screenMode
    ? screenSelection.source === 'remote'
      ? copy('Paylaşılan ekran', 'Shared screen')
      : copy('Ekranınız paylaşılıyor', 'Your screen is being shared')
    : copy('Katılımcı kamerası', 'Participant camera');
  return (
    <div className={`tr-call-stage ${screenMode ? 'is-presenting' : ''}`} ref={stage}>
      <div className="tr-call-stage-caption">
        {screenSelection.both ? (
          <ScreenShareSwitcher
            source={screenSelection.source}
            onSelect={screenSelection.select}
            remoteName={member.name}
          />
        ) : (
          <span>{screenMode ? label : member.name}</span>
        )}
        <MicrophoneStatus muted={Boolean(state.remoteMuted)} name={member.name} />
        <button
          type="button"
          aria-label={copy('Tam ekran', 'Fullscreen')}
          onClick={() => {
            if (!stage.current?.requestFullscreen) {
              setFullscreenError(true);
              return;
            }
            void stage.current.requestFullscreen().catch(() => setFullscreenError(true));
          }}
        >
          <FullscreenRounded />
        </button>
      </div>
      {screenMode || state.remoteCameraEnabled ? (
        <CallMedia
          stream={main}
          label={label}
          interrupted={state.connection === 'recovering' || state.connection === 'failed'}
        />
      ) : (
        <div className="tr-call-voice-stage">
          <UserAvatar
            className="tr-call-stage-avatar"
            displayName={member.name}
            profileImageUrl={member.avatarUrl}
            size="lg"
            isDark={theme === 'dark'}
          />
          <h2>{member.name}</h2>
          <p>{copy('Sesli görüşme', 'Voice call')}</p>
        </div>
      )}
      {screenMode && state.remoteCameraEnabled && (
        <div className="tr-call-remote-thumbnail">
          <CallMedia stream={state.remoteCamera} label={copy('Katılımcı kamerası', 'Participant camera')} />
          <span>{member.name}</span>
        </div>
      )}
      {state.cameraEnabled && (
        <div className={`tr-call-self corner-${screenMode && state.remoteCameraEnabled && corner === 3 ? 0 : corner}`}>
          <CallMedia stream={state.localCamera} label={copy('Kamera önizlemeniz', 'Your camera preview')} local />
          <div>
            <span>{copy('Siz', 'You')}</span>
            <button
              type="button"
              aria-label={copy('Önizlemeyi taşı', 'Move preview')}
              onClick={() => setCorner(c => (c + 1) % (screenMode && state.remoteCameraEnabled ? 3 : 4))}
            >
              <SwapHorizRounded fontSize="small" />
            </button>
          </div>
        </div>
      )}
      {fullscreenError && (
        <p className="tr-call-stage-message" role="status">
          {copy('Tam ekran açılamadı. Görüşme devam ediyor.', 'Fullscreen unavailable. The call continues.')}
        </p>
      )}
      {state.connection === 'recovering' && (
        <p className="tr-call-stage-message" role="status">
          {copy('Bağlantı yeniden kuruluyor…', 'Reconnecting…')}
        </p>
      )}
      {!screenMode && state.screenStopped && (
        <p className="tr-call-stage-message" role="status">
          {copy('Ekran paylaşımı durduruldu', 'Screen sharing stopped')}
        </p>
      )}
    </div>
  );
}
