import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import RemoveRounded from '@/components/icons/material/RemoveRounded';
import PresentToAllRounded from '@/components/icons/material/PresentToAllRounded';
import StopScreenShareRounded from '@/components/icons/material/StopScreenShareRounded';
import UserAvatar from '@/components/ui/UserAvatar';
import { useTheme } from '@/context/ThemeContext';
import { useGroupVoiceCall } from '../context/voiceCallContexts';
import { useCallCopy } from '../hooks/useCallCopy';
import { useCallShortcuts } from '../hooks/useCallShortcuts';
import { useGroupScreens, useRoomSpeaking } from '../hooks/useGroupMedia';
import { useJoinAnnouncements } from '../hooks/useJoinAnnouncements';
import type { CallMember, CallView } from '../types';
import { callErrorMessage } from '../utils/callAvailability';
import { callReturnPath } from '../utils/callNavigation';
import { activeMembers, invitedMembers } from '../utils/groupCallRoom';
import { CallChatSidebar } from './CallChatSidebar';
import { CallMedia } from './CallMedia';
import { ConnectionQuality } from './ConnectionQuality';
import { GroupCallControls, type CallSidePanel } from './GroupCallControls';
import { GroupCallIdentity } from './GroupCallParts';
import { ParticipantsPanel, RingAgainButton } from './GroupCallPeople';
import { MicrophoneStatus } from './MicrophoneStatus';

function scrollParticipantStrip(event: React.KeyboardEvent<HTMLDivElement>) {
  const strip = event.currentTarget;
  const max = strip.scrollWidth - strip.clientWidth;
  if (event.target !== strip || max <= 0) return;

  const positions: Record<string, number> = {
    ArrowLeft: strip.scrollLeft - strip.clientWidth / 2,
    ArrowRight: strip.scrollLeft + strip.clientWidth / 2,
    Home: 0,
    End: max,
  };
  const position = positions[event.key];
  if (typeof position !== 'number') return;
  event.preventDefault();
  strip.scrollLeft = Math.max(0, Math.min(max, position));
}

/** Worst round trip among connected participants: one weak link is what everyone hears. */
function GroupConnectionBadge() {
  const { state } = useGroupVoiceCall();
  if (!state?.call) return null;
  const values = state.connected.map(id => state.roundTrip?.[id]).filter((v): v is number => typeof v === 'number');
  const phase = !state.online ? 'recovering' : state.connected.length ? 'connected' : 'connecting';
  return <ConnectionQuality phase={phase} rtt={values.length ? Math.max(...values) : null} />;
}

/** The shared screen, with a switcher when several members share and a note while it is this member's own. */
function ScreenStage({ media }: { media: ReturnType<typeof useGroupScreens> }) {
  const { manager, state } = useGroupVoiceCall();
  const copy = useCallCopy();
  const { screens, selected } = media;
  if (!manager || !state || !selected) return null;
  const ownShare = selected.userId === manager.userId;
  return (
    <div className={`tr-group-screen-stage ${ownShare ? 'is-own-share' : ''}`}>
      <div className="tr-group-screen-heading">
        <PresentToAllRounded fontSize="small" />
        <strong>
          {selected.label} · {copy('Ekran paylaşımı', 'Screen sharing')}
        </strong>
        <div className="tr-call-share-switcher" aria-label={copy('Paylaşılan ekranlar', 'Shared screens')}>
          {screens.length > 1 &&
            screens.map(screen => (
              <button
                key={screen.userId}
                type="button"
                aria-pressed={screen.userId === selected.userId}
                onClick={() => media.select(screen.userId)}
              >
                <span>{screen.label}</span>
              </button>
            ))}
        </div>
      </div>
      {ownShare && (
        <div className="tr-call-own-share" role="status">
          <PresentToAllRounded />
          <strong>{copy('Ekranınızı paylaşıyorsunuz', 'You are sharing your screen')}</strong>
          <span>
            {copy(
              'Diğer katılımcılar ekranınızı görüyor. Küçük önizleme yalnızca size görünür.',
              'Others can see your screen. The small preview is only visible to you.',
            )}
          </span>
          <button
            type="button"
            aria-label={copy('Ekran paylaşımını durdur', 'Stop screen sharing')}
            onClick={() => void manager.toggleScreen()}
          >
            <StopScreenShareRounded fontSize="small" />
            {copy('Paylaşımı durdur', 'Stop sharing')}
          </button>
        </div>
      )}
      <CallMedia
        stream={selected.stream}
        label={copy('Paylaşılan ekran', 'Shared screen')}
        interrupted={!ownShare && !state.connected.includes(selected.userId)}
      />
    </div>
  );
}

function ParticipantTile({ member, speaking }: { member: CallMember; speaking: boolean }) {
  const { manager, state } = useGroupVoiceCall();
  const copy = useCallCopy();
  if (!manager || !state) return null;
  const self = member.userId === manager.userId;
  const connected = self ? state.online : state.connected.includes(member.userId);
  const remote = state.video?.find(v => v.userId === member.userId);
  const camera = self ? state.localCamera : remote?.camera;
  const cameraEnabled = self ? Boolean(state.localCamera) : remote?.cameraEnabled;
  const handRaised = self ? state.handRaised : remote?.handRaised;
  const status = connected ? copy('Bağlandı', 'Connected') : copy('Bağlanıyor…', 'Connecting…');
  return (
    <article
      className={`tr-group-call-tile ${self ? 'is-self' : ''} ${cameraEnabled ? 'has-camera' : ''} ${speaking ? 'is-speaking' : ''}`}
    >
      {cameraEnabled ? (
        <CallMedia
          stream={camera ?? null}
          label={
            self ? copy('Kamera önizlemeniz', 'Your camera preview') : `${member.name} · ${copy('Kamera', 'Camera')}`
          }
          local={self}
          interrupted={!connected}
        />
      ) : (
        <UserAvatar
          className="tr-call-stage-avatar"
          displayName={member.name}
          profileImageUrl={member.avatarUrl}
          size="lg"
          isDark
        />
      )}
      <div className="tr-group-call-nameplate">
        <h2>
          <span className="tr-group-call-tile-name" title={member.name}>
            {member.name}
          </span>
          {self && <span className="tr-group-call-tile-self">{copy('Siz', 'You')}</span>}
        </h2>
        {handRaised && (
          <span className="tr-group-call-tile-hand" role="img" aria-label={copy('El kaldırdı', 'Hand raised')}>
            ✋
          </span>
        )}
        <MicrophoneStatus
          muted={Boolean(self ? state.muted : remote?.muted)}
          name={member.name}
          className="tr-group-call-tile-mic"
        />
      </div>
      <p className={connected ? 'is-connected' : ''}>
        <span className={`tr-call-dot ${connected ? 'connected' : ''}`} aria-hidden="true" />
        <span className="tr-group-call-tile-state" title={status}>
          {status}
        </span>
      </p>
    </article>
  );
}

const MAX_WAITING_NAMES = 6;

/** Shown while nobody else has joined: who was invited, and a way to ring them again. */
function WaitingForOthers({ invited }: { invited: CallMember[] }) {
  const copy = useCallCopy();
  return (
    <div className="tr-group-call-waiting">
      <strong>{copy('Diğer katılımcılar bekleniyor', 'Waiting for others to join')}</strong>
      <span>
        {invited.length
          ? copy(
              'Grup üyeleri sohbetteki görüşme bandından katılabilir.',
              'Group members can join from the call banner in the chat.',
            )
          : copy('Bu sohbette başka üye yok.', 'There are no other members in this conversation.')}
      </span>
      {invited.length > 0 && (
        <ul>
          {invited.slice(0, MAX_WAITING_NAMES).map(member => (
            <li key={member.userId}>
              <UserAvatar displayName={member.name} profileImageUrl={member.avatarUrl} size="sm" isDark />
              <span className="tr-group-call-waiting-name">{member.name}</span>
              <em>{copy('Katılmadı', 'Not joined')}</em>
              <RingAgainButton member={member} />
            </li>
          ))}
          {invited.length > MAX_WAITING_NAMES && <li className="is-more">+{invited.length - MAX_WAITING_NAMES}</li>}
        </ul>
      )}
    </div>
  );
}

function SidePanel({
  room,
  panel,
  onChange,
}: {
  room: CallView;
  panel: CallSidePanel;
  onChange: (panel: CallSidePanel | null) => void;
}) {
  const copy = useCallCopy();
  return (
    <div className="tr-call-side">
      <div className="tr-call-side-tabs" role="tablist" aria-label={copy('Görüşme paneli', 'Call panel')}>
        <button type="button" role="tab" aria-selected={panel === 'people'} onClick={() => onChange('people')}>
          {copy('Katılımcılar', 'Participants')} <span>{activeMembers(room).length}</span>
        </button>
        <button type="button" role="tab" aria-selected={panel === 'chat'} onClick={() => onChange('chat')}>
          {copy('Sohbet', 'Chat')}
        </button>
        <button
          type="button"
          className="tr-call-side-close"
          aria-label={copy('Paneli kapat', 'Close panel')}
          title={copy('Paneli kapat', 'Close panel')}
          onClick={() => onChange(null)}
        >
          <RemoveRounded fontSize="small" />
        </button>
      </div>
      {panel === 'people' ? (
        <ParticipantsPanel room={room} />
      ) : (
        <CallChatSidebar key={room.id} groupId={room.groupId} />
      )}
    </div>
  );
}

export function GroupCallPage() {
  const { manager, state } = useGroupVoiceCall();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const copy = useCallCopy();
  const [panel, setPanel] = useState<CallSidePanel | null>(null);
  const media = useGroupScreens();
  const speaking = useRoomSpeaking();
  const room = state?.call;
  const announcement = useJoinAnnouncements(room);
  useCallShortcuts(manager, room);

  if (!manager || !state || !room) return null;
  const members = activeMembers(room);
  const waiting = members.length <= 1;
  const presenting = Boolean(media.selected);
  const error = callErrorMessage(state.error, copy('tr', 'en') === 'en');
  return (
    <div className={`tr-calls tr-call-page tr-call-page-v2 ${theme === 'dark' ? 'tr-calls-dark' : ''}`}>
      <header className="tr-call-page-header">
        <div className="tr-call-page-title">
          <GroupCallIdentity room={room} pill />
          {!waiting && <GroupConnectionBadge />}
        </div>
        <div className="tr-call-page-actions">
          <button
            type="button"
            title={copy('Küçült', 'Minimize')}
            onClick={() => navigate(callReturnPath(location.state, room.groupId))}
          >
            <RemoveRounded fontSize="small" />
            <span className="tr-call-action-label">{copy('Küçült', 'Minimize')}</span>
          </button>
        </div>
      </header>
      <div className={`tr-call-page-body ${panel ? 'with-chat' : ''}`}>
        <section
          className={`tr-call-stage tr-group-call-stage${presenting ? ' is-presenting' : ''}${state.localScreen ? ' is-sharing-local' : ''}`}
          aria-label={copy('Görüşme katılımcıları', 'Call participants')}
        >
          {presenting && <ScreenStage media={media} />}
          <div
            className={`tr-group-call-grid ${presenting ? 'with-screen' : ''} ${waiting && !presenting ? 'is-waiting' : ''}`}
            data-count={members.length}
            role="group"
            aria-label={copy('Katılımcı kartları', 'Participant tiles')}
            tabIndex={0}
            onKeyDown={presenting ? scrollParticipantStrip : undefined}
          >
            {members.map(member => (
              <ParticipantTile key={member.userId} member={member} speaking={speaking.has(member.userId)} />
            ))}
            {waiting && !presenting && <WaitingForOthers invited={invitedMembers(room, manager.userId)} />}
          </div>
          {error && (
            <div className="tr-call-stage-notice" role="alert">
              <span>{error}</span>
              <button type="button" onClick={manager.dismissError}>
                {copy('Kapat', 'Close')}
              </button>
            </div>
          )}
          <GroupCallControls
            variant="bar"
            panel={panel}
            onPanel={next => setPanel(current => (current === next ? null : next))}
          />
        </section>
        {panel && <SidePanel room={room} panel={panel} onChange={setPanel} />}
      </div>
      <span className="tr-call-sr-only" role="status" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}
