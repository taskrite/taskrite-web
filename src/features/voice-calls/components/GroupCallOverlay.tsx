import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import PhoneOutlined from '@/components/icons/material/PhoneOutlined';
import ChatBubbleOutlineRounded from '@/components/icons/material/ChatBubbleOutlineRounded';
import CloseRounded from '@/components/icons/material/CloseRounded';
import { useGroupVoiceCall, useVoiceCall } from '../context/voiceCallContexts';
import { useCallConversationName } from '../hooks/groupCallHooks';
import { useCallCopy } from '../hooks/useCallCopy';
import { formatCallDuration } from '../hooks/useCallDuration';
import { useGroupCallSummary, type GroupCallSummaryData } from '../hooks/useGroupCallSummary';
import { useGroupScreens, useRoomSpeaking } from '../hooks/useGroupMedia';
import { activeCall, type CallView } from '../types';
import { callErrorMessage } from '../utils/callAvailability';
import { conversationPath, isConversationOpen } from '../utils/callNavigation';
import { activeMembers, memberNames } from '../utils/groupCallRoom';
import { CallMedia } from './CallMedia';
import { FloatingCallCard } from './FloatingCallCard';
import { GroupCallControls } from './GroupCallControls';
import { AvatarStack, GroupCallIdentity, GroupMediaStatus, OpenGroupCall } from './GroupCallParts';
import { IncomingCallNotification, useRingtone } from './IncomingCallNotification';

function FloatingGroupCall({ room }: { room: CallView }) {
  const { manager, state } = useGroupVoiceCall();
  const copy = useCallCopy();
  const navigate = useNavigate();
  const members = activeMembers(room);
  const media = useGroupScreens();
  const speaking = useRoomSpeaking();
  const remoteCamera = state?.video?.find(v => v.cameraEnabled && v.camera)?.camera;
  const preview = media.selected?.stream ?? remoteCamera ?? state?.localCamera;
  const talking = members.filter(m => speaking.has(m.userId) && m.userId !== manager?.userId);
  const previewLabel = () => {
    if (media.selected) return copy('Paylaşılan ekran', 'Shared screen');
    return remoteCamera
      ? copy('Katılımcı kamerası', 'Participant camera')
      : copy('Kamera önizlemeniz', 'Your camera preview');
  };
  return (
    <FloatingCallCard
      className="tr-group-call-floating"
      label={copy('Aktif grup görüşmesi', 'Active group call')}
      identity={<GroupCallIdentity room={room} />}
    >
      {minimized => (
        <>
          {!minimized && (
            <div className="tr-group-call-roster">
              <AvatarStack members={members} />
              <p title={memberNames(members)}>
                {talking.length ? `${memberNames(talking)} · ${copy('konuşuyor', 'speaking')}` : memberNames(members)}
              </p>
            </div>
          )}
          {!minimized && (media.selected || preview) && (
            <CallMedia stream={preview ?? null} label={previewLabel()} local={!media.selected && !remoteCamera} />
          )}
          {!minimized && <GroupMediaStatus showRemoteMicrophones />}
          {minimized && (
            <span className="tr-call-sr-only">
              <GroupMediaStatus showRemoteMicrophones />
            </span>
          )}
          <div className="tr-call-floating-footer">
            <div className="tr-call-mini-actions">
              <OpenGroupCall room={room} />
              {!minimized && (
                <button
                  type="button"
                  aria-label={copy('Grup sohbetini aç', 'Open group chat')}
                  title={copy('Grup sohbetini aç', 'Open group chat')}
                  onClick={() => navigate(conversationPath(room.groupId))}
                >
                  <ChatBubbleOutlineRounded fontSize="small" />
                </button>
              )}
            </div>
            <GroupCallControls />
          </div>
        </>
      )}
    </FloatingCallCard>
  );
}

function ParticipantAudio({ stream, name }: { stream: MediaStream; name: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [blocked, setBlocked] = useState(false);
  const copy = useCallCopy();
  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    let cancelled = false;
    element.srcObject = stream;
    setBlocked(false);
    void element.play().catch(() => {
      if (!cancelled) setBlocked(true);
    });
    return () => {
      cancelled = true;
      element.srcObject = null;
    };
  }, [stream]);
  return (
    <>
      <audio ref={audio} autoPlay aria-label={`${name} · ${copy('Görüşme sesi', 'Call audio')}`} />
      {blocked && (
        <button
          type="button"
          className="tr-call-open"
          onClick={() =>
            void audio.current
              ?.play()
              .then(() => setBlocked(false))
              .catch(() => {})
          }
        >
          {name}: {copy('Sesi aç', 'Enable audio')}
        </button>
      )}
    </>
  );
}

/** After leaving a group call: how long you were in it, how many people took part, and the next step. */
function GroupCallSummary({ summary, onClose }: { summary: GroupCallSummaryData; onClose: () => void }) {
  const { manager, state } = useGroupVoiceCall();
  const navigate = useNavigate();
  const copy = useCallCopy();
  const title =
    useCallConversationName(summary.productId, summary.groupId, manager?.userId) ||
    copy('Grup görüşmesi', 'Group call');
  const room = state?.calls[summary.groupId];
  const canRejoin = !summary.ended && room?.id === summary.id && activeCall(room);
  return (
    <div className="tr-call-notice tr-call-summary" role="status">
      <div className="tr-call-summary-text">
        <strong>
          {canRejoin ? copy('Görüşmeden ayrıldınız', 'You left the call') : copy('Görüşme bitti', 'Call ended')}
        </strong>
        <span>
          {title} · {formatCallDuration(summary.seconds)} · {summary.people}{' '}
          {copy('katılımcı', summary.people === 1 ? 'participant' : 'participants')}
        </span>
      </div>
      <div className="tr-call-summary-actions">
        <button
          type="button"
          onClick={() => {
            onClose();
            navigate(conversationPath(summary.groupId));
          }}
        >
          <ChatBubbleOutlineRounded fontSize="small" />
          {copy('Sohbete git', 'Open chat')}
        </button>
        {canRejoin && (
          <button
            type="button"
            disabled={!state?.online || state.busy || Boolean(state.call)}
            onClick={() => {
              onClose();
              void manager?.join(summary.groupId);
            }}
          >
            <PhoneOutlined fontSize="small" />
            {copy('Tekrar katıl', 'Rejoin')}
          </button>
        )}
        <button type="button" aria-label={copy('Kapat', 'Close')} onClick={onClose}>
          <CloseRounded fontSize="small" />
        </button>
      </div>
    </div>
  );
}

export function GroupCallOverlay() {
  const { manager, state } = useGroupVoiceCall();
  const { state: direct } = useVoiceCall();
  const copy = useCallCopy();
  const location = useLocation();
  const incoming = state?.incoming;
  const showIncoming = Boolean(
    incoming && !state?.call && state?.online && direct?.enabled && !direct.busy && !activeCall(direct.call),
  );
  useRingtone(showIncoming);
  const ending = useGroupCallSummary(state?.call, state?.calls, state?.error);
  if (!manager || !state) return null;
  const call = state.call;
  const matchingChat = isConversationOpen(location, call?.groupId);
  const onCallPage = location.pathname === `/calls/${call?.id}`;
  const caller = incoming?.members.find(m => m.userId === incoming.callerId);
  const error = callErrorMessage(state.error, copy('tr', 'en') === 'en');
  return (
    <>
      {showIncoming && (
        <IncomingCallNotification
          label={copy('Gelen grup araması', 'Incoming group call')}
          eyebrow={copy('Gelen grup araması', 'Incoming group call')}
          title={caller?.name ?? copy('Grup görüşmesi', 'Group call')}
          avatarUrl={caller?.avatarUrl}
          description={copy('Grup görüşmesine davet ediyor', 'invites you to a group call')}
          busy={state.busy}
          disabled={!state.online || !direct?.enabled}
          acceptLabel={copy('Katıl', 'Join')}
          onAccept={() => void manager.acceptIncoming()}
          onDecline={() => void manager.declineIncoming()}
          error={error}
        />
      )}
      {call && (
        <>
          {!matchingChat && !onCallPage && <FloatingGroupCall room={call} />}
          {state.audio.map(a => (
            <ParticipantAudio
              key={a.userId}
              stream={a.stream}
              name={call.members.find(m => m.userId === a.userId)?.name ?? copy('Katılımcı', 'Participant')}
            />
          ))}
        </>
      )}
      {ending.summary && !call && !error && !showIncoming && (
        <GroupCallSummary summary={ending.summary} onClose={ending.dismiss} />
      )}
      {error && !showIncoming && !onCallPage && (
        <div className="tr-call-notice" role="alert">
          <span>{error}</span>
          <button type="button" onClick={manager.dismissError}>
            {copy('Kapat', 'Close')}
          </button>
        </div>
      )}
    </>
  );
}
