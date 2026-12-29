import React from 'react';
import { useNavigate } from 'react-router-dom';
import ChatBubbleOutlineRounded from '@/components/icons/material/ChatBubbleOutlineRounded';
import { useVoiceCall } from '../context/voiceCallContexts';
import { useCallCopy } from '../hooks/useCallCopy';
import { conversationPath } from '../utils/callNavigation';
import { CallControls } from './CallControls';
import { CallMedia } from './CallMedia';
import { CallIdentity, MediaStatus, OpenCall } from './DirectCallParts';
import { FloatingCallCard } from './FloatingCallCard';
import { ScreenShareSwitcher, useScreenShareSelection } from './ScreenShareSelection';

/** The running call while browsing pages other than its conversation. */
export function FloatingCall() {
  const { manager, state } = useVoiceCall();
  const navigate = useNavigate();
  const copy = useCallCopy();
  const screenSelection = useScreenShareSelection(state);
  if (!state?.call) return null;
  const video = screenSelection.source ? screenSelection.stream : state.remoteCameraEnabled ? state.remoteCamera : null;
  const videoLabel = () => {
    if (screenSelection.source === 'remote') return copy('Paylaşılan ekran', 'Shared screen');
    if (screenSelection.source === 'local') return copy('Ekranınız paylaşılıyor', 'Your screen is being shared');
    return copy('Görüşme önizlemesi', 'Call preview');
  };
  const remoteName = state.call.members.find(m => m.userId !== manager?.userId)?.name;
  return (
    <FloatingCallCard
      className="tr-direct-call-floating"
      label={copy('Aktif sesli arama', 'Active voice call')}
      identity={<CallIdentity />}
    >
      {minimized => (
        <>
          {!minimized && screenSelection.both && (
            <ScreenShareSwitcher
              source={screenSelection.source}
              onSelect={screenSelection.select}
              remoteName={remoteName ?? copy('Katılımcı', 'Participant')}
            />
          )}{' '}
          {!minimized && video && <CallMedia stream={video} label={videoLabel()} />}
          {!minimized && <MediaStatus />}
          <div className="tr-call-floating-footer">
            <div className="tr-call-mini-actions">
              <OpenCall iconOnly={minimized} />
              {!minimized && (
                <button
                  type="button"
                  aria-label={copy('Sohbete dön', 'Return to chat')}
                  title={copy('Sohbete dön', 'Return to chat')}
                  onClick={() => navigate(conversationPath(state.call!.groupId))}
                >
                  <ChatBubbleOutlineRounded fontSize="small" />
                </button>
              )}
            </div>
            <CallControls compact />
          </div>
        </>
      )}
    </FloatingCallCard>
  );
}
