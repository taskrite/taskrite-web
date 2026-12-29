import React, { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import ChatBubbleOutlineRounded from '@/components/icons/material/ChatBubbleOutlineRounded';
import RemoveRounded from '@/components/icons/material/RemoveRounded';
import { useTheme } from '@/context/ThemeContext';
import { useVoiceCall } from '../context/voiceCallContexts';
import { useCallCopy } from '../hooks/useCallCopy';
import { activeCall } from '../types';
import { callReturnPath } from '../utils/callNavigation';
import { CallChatSidebar } from './CallChatSidebar';
import { CallControls } from './CallControls';
import { CallStage } from './CallStage';
import { ConnectionQuality } from './ConnectionQuality';
import { CallIdentity } from './DirectCallParts';

/** Connection quality for the call page header: state plus the measured round trip. */
function ConnectionBadge() {
  const { state } = useVoiceCall();
  if (!state?.call) return null;
  const { connection, roundTripMs } = state;
  const phase = connection === 'recovering' || connection === 'connected' ? connection : 'connecting';
  return <ConnectionQuality phase={phase} rtt={roundTripMs} />;
}

export function DirectCallPage() {
  const { callId } = useParams();
  const { manager, state } = useVoiceCall();
  const { theme } = useTheme();
  const copy = useCallCopy();
  const location = useLocation();
  const navigate = useNavigate();
  const [chatOpen, setChatOpen] = useState(false);
  const call = state?.call;
  if (!manager || !call || !call.owned || call.id !== callId || !activeCall(call)) return null;
  return (
    <div className={`tr-calls tr-call-page ${theme === 'dark' ? 'tr-calls-dark' : ''}`}>
      <header className="tr-call-page-header">
        <div className="tr-call-page-title">
          <CallIdentity />
          <ConnectionBadge />
        </div>
        <div className="tr-call-page-actions">
          <button
            type="button"
            aria-pressed={chatOpen}
            title={copy('Sohbet', 'Chat')}
            onClick={() => setChatOpen(v => !v)}
          >
            <ChatBubbleOutlineRounded fontSize="small" />
            <span className="tr-call-action-label">{copy('Sohbet', 'Chat')}</span>
          </button>
          <button
            type="button"
            title={copy('Küçült', 'Minimize')}
            onClick={() => navigate(callReturnPath(location.state, call.groupId))}
          >
            <RemoveRounded fontSize="small" />
            <span className="tr-call-action-label">{copy('Küçült', 'Minimize')}</span>
          </button>
        </div>
      </header>
      <div className={`tr-call-page-body ${chatOpen ? 'with-chat' : ''}`}>
        <CallStage />
        {chatOpen && <CallChatSidebar key={call.id} groupId={call.groupId} />}
      </div>
      <footer className="tr-call-page-footer">
        <CallControls bar />
        <p>
          {copy(
            'Kamera ve ekran yalnızca siz açınca paylaşılır.',
            'Camera and screen are shared only when you turn them on.',
          )}
        </p>
      </footer>
    </div>
  );
}
