import React, { useEffect, useRef, useState } from 'react';
import { Navigate, useLocation, useParams } from 'react-router-dom';
import CallEndRounded from '@/components/icons/material/CallEndRounded';
import CloseRounded from '@/components/icons/material/CloseRounded';
import { useTheme } from '@/context/ThemeContext';
import { useGroupVoiceCall, useVoiceCall } from '../context/voiceCallContexts';
import { useCallCopy } from '../hooks/useCallCopy';
import { sendCallReply } from '../api/callReply';
import { activeCall, type CallState } from '../types';
import { availabilityMessage, callErrorMessage } from '../utils/callAvailability';
import { conversationPath, isConversationOpen } from '../utils/callNavigation';
import { CallSummary } from './CallSummary';
import { DirectCallPage } from './DirectCallPage';
import { CallIdentity, MediaStatus, OpenCall } from './DirectCallParts';
import { FloatingCall } from './FloatingCall';
import { GroupCallPanel } from './GroupCallEntry';
import { GroupCallOverlay } from './GroupCallOverlay';
import { GroupCallPage } from './GroupCallPage';
import { IncomingCallNotification, useRingtone } from './IncomingCallNotification';
import './calls.css';
import './callExperience.css';

export { VoiceCallButton } from './VoiceCallButton';

/** How long the notice of an ended call stays when nobody closes it. */
const SUMMARY_VISIBLE_MS = 15_000;
const NOTICE_VISIBLE_MS = 7_000;

/** Band above the conversation a call belongs to. */
export function CallPanel({ groupId }: { groupId: number }) {
  const { manager, state } = useVoiceCall();
  const copy = useCallCopy();
  if (!manager || !state?.call?.owned || state.call.groupId !== groupId || !activeCall(state.call))
    return <GroupCallPanel groupId={groupId} />;
  return (
    <section className="tr-call-chat-status" aria-label={copy('Aktif sesli arama', 'Active voice call')}>
      <CallIdentity />
      <MediaStatus />
      <OpenCall />
      <button
        type="button"
        className="tr-call-hangup"
        aria-label={copy('Aramayı bitir', 'End call')}
        onClick={() => void manager.end()}
      >
        <CallEndRounded fontSize="small" />
      </button>
    </section>
  );
}

export function CallPage() {
  const { callId } = useParams();
  const { state } = useVoiceCall();
  const { state: groupState } = useGroupVoiceCall();
  const directCall = state?.call;
  const groupCall = groupState?.call;
  const direct = directCall?.id === callId ? directCall : null;
  const group = groupCall?.id === callId ? groupCall : null;
  const call = direct ?? group;
  const lastConversation = useRef<{ id: string; groupId: number } | null>(null);
  useEffect(() => {
    if (call) lastConversation.current = { id: call.id, groupId: call.groupId };
  }, [call]);
  if (direct?.owned && activeCall(direct)) return <DirectCallPage />;
  if (group?.owned && activeCall(group)) return <GroupCallPage />;
  const groupId = call?.groupId ?? (lastConversation.current?.id === callId ? lastConversation.current?.groupId : null);
  return <Navigate to={groupId ? conversationPath(groupId) : '/crm/chat'} replace />;
}

function useCallStateLabels(): Record<CallState, string> {
  const copy = useCallCopy();
  return {
    Ringing: copy('Aranıyor…', 'Calling…'),
    Connecting: copy('Bağlanıyor…', 'Connecting…'),
    Connected: copy('Bağlandı', 'Connected'),
    Rejected: copy('Arama reddedildi', 'Call declined'),
    Missed: copy('Yanıt yok', 'No answer'),
    Cancelled: copy('Arama iptal edildi', 'Call cancelled'),
    Failed: copy('Bağlantı kurulamadı', 'Connection failed'),
    Ended: copy('Görüşme sona erdi', 'Call ended'),
  };
}

export function CallOverlay() {
  const { manager, state } = useVoiceCall();
  const { theme } = useTheme();
  const location = useLocation();
  const copy = useCallCopy();
  const audio = useRef<HTMLAudioElement>(null);
  const [playbackBlocked, setPlaybackBlocked] = useState(false);
  const stateLabels = useCallStateLabels();
  const call = state?.call;
  const incoming = Boolean(call && !call.owned && call.callerId !== manager?.userId && call.state === 'Ringing');
  useRingtone(incoming && Boolean(state?.online && state.enabled));
  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    element.srcObject = state?.remoteAudio ?? null;
    setPlaybackBlocked(false);
    if (state?.remoteAudio) void element.play().catch(() => setPlaybackBlocked(true));
    return () => {
      element.srcObject = null;
    };
  }, [state?.remoteAudio]);
  const summary = Boolean(call && call.state === 'Ended' && call.connectedAt);
  useEffect(() => {
    if (!call || activeCall(call)) return;
    const timer = setTimeout(() => manager?.dismiss(), summary ? SUMMARY_VISIBLE_MS : NOTICE_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [call, manager, summary]);
  if (!manager || !state) return null;
  const member = call?.members.find(m => m.userId !== manager.userId);
  const english = copy('tr', 'en') === 'en';
  const error = callErrorMessage(state.error, english);
  const onCallPage = call && location.pathname === `/calls/${call.id}`;
  const matchingChat = isConversationOpen(location, call?.groupId);
  return (
    <div className={`tr-calls ${theme === 'dark' ? 'tr-calls-dark' : ''}`}>
      <GroupCallOverlay />
      <audio ref={audio} autoPlay aria-label={copy('Görüşme sesi', 'Call audio')} />
      {playbackBlocked && (
        <div className="tr-call-notice">
          <button
            type="button"
            onClick={() =>
              void audio.current
                ?.play()
                .then(() => setPlaybackBlocked(false))
                .catch(() => {})
            }
          >
            {copy('Görüşme sesini aç', 'Enable call audio')}
          </button>
        </div>
      )}
      {incoming && (
        <IncomingCallNotification
          label={copy('Gelen sesli arama', 'Incoming voice call')}
          eyebrow={copy('Gelen sesli arama', 'Incoming voice call')}
          title={member?.name}
          avatarUrl={member?.avatarUrl}
          description={copy('Sesli arıyor', 'is calling you')}
          busy={state.busy}
          disabled={!state.online || !state.enabled}
          onAccept={() => void manager.accept()}
          onAcceptVideo={() => void manager.accept({ video: true })}
          onReply={async text => {
            await sendCallReply(call!.groupId, text);
            await manager.end();
          }}
          onDecline={() => void manager.end()}
          error={error}
        />
      )}
      {call?.owned && activeCall(call) && !onCallPage && !matchingChat && <FloatingCall />}
      {call && summary && !error && <CallSummary key={call.id} call={call} onClose={manager.dismiss} />}
      {call && !activeCall(call) && !summary && !error && (
        <div className="tr-call-notice" role="status">
          <span>{call.endReason ? availabilityMessage(call.endReason, english) : stateLabels[call.state]}</span>
          <button type="button" aria-label={copy('Kapat', 'Close')} onClick={manager.dismiss}>
            <CloseRounded fontSize="small" />
          </button>
        </div>
      )}
      {error && !incoming && (
        <div className="tr-call-notice" role="alert">
          <span>{error}</span>
          <button type="button" aria-label={copy('Kapat', 'Close')} onClick={manager.dismissError}>
            <CloseRounded fontSize="small" />
          </button>
        </div>
      )}
    </div>
  );
}
