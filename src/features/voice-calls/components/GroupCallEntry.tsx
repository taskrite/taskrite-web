import React, { useEffect, useState } from 'react';
import PhoneOutlined from '@/components/icons/material/PhoneOutlined';
import { useGroupVoiceCall, useVoiceCall } from '../context/voiceCallContexts';
import { useCallConversationName } from '../hooks/groupCallHooks';
import { useCallCopy } from '../hooks/useCallCopy';
import { activeCall } from '../types';
import { availabilityMessage } from '../utils/callAvailability';
import { activeMembers, isOpenElsewhere, memberNames } from '../utils/groupCallRoom';
import { GroupCallControls } from './GroupCallControls';
import { GroupCallLobby } from './GroupCallLobby';
import { AvatarStack, GroupCallIdentity, OpenGroupCall } from './GroupCallParts';
import { MicrophoneStatus } from './MicrophoneStatus';

/** Join entry points open the pre-join check instead of joining blind. */
function useLobby(groupId: number) {
  const [open, setOpen] = useState(false);
  const { manager, state } = useGroupVoiceCall();
  const copy = useCallCopy();
  const room = state?.calls[groupId];
  const name = useCallConversationName(room?.productId ?? manager?.productId, groupId, manager?.userId);
  return {
    open: () => setOpen(true),
    element: open ? (
      <GroupCallLobby
        groupId={groupId}
        title={name || copy('Grup görüşmesi', 'Group call')}
        onClose={() => setOpen(false)}
      />
    ) : null,
  };
}

export function GroupVoiceCallButton({ groupId }: { groupId: number }) {
  const { manager, state } = useGroupVoiceCall();
  const { state: direct } = useVoiceCall();
  const copy = useCallCopy();
  const lobby = useLobby(groupId);
  useEffect(() => {
    void manager?.watch(groupId);
    return () => manager?.unwatch(groupId);
  }, [manager, groupId]);
  const room = state?.calls[groupId];
  const participating = Boolean(state?.call);
  const anotherTab = !state?.cleanupPending && isOpenElsewhere(room, manager?.userId);
  const launchTitle = () => {
    if (!direct?.enabled)
      return direct?.availability
        ? availabilityMessage(direct.availability.reason, copy('tr', 'en') === 'en')
        : copy('Sesli arama kullanılamıyor', 'Voice calling unavailable');
    if (state?.cleanupPending) return copy('Önceki bağlantıyı kapat ve katıl', 'Close previous connection and join');
    if (anotherTab) return copy('Görüşme başka bir sekmede açık', 'Call is open in another tab');
    return room ? copy('Görüşmeye katıl', 'Join call') : copy('Grup görüşmesi başlat', 'Start group call');
  };
  const title = launchTitle();
  return (
    <>
      <button
        type="button"
        className="tr-call-launch"
        title={title}
        aria-label={title}
        disabled={
          !manager ||
          !direct?.enabled ||
          !state?.online ||
          state.busy ||
          participating ||
          anotherTab ||
          direct.busy ||
          activeCall(direct.call)
        }
        onClick={() => (state?.cleanupPending ? void manager?.join(groupId) : lobby.open())}
      >
        <PhoneOutlined fontSize="small" />
      </button>
      {lobby.element}
    </>
  );
}

/** Band above an open conversation: who is in the call, plus join or the compact controls. */
export function GroupCallPanel({ groupId }: { groupId: number }) {
  const { manager, state } = useGroupVoiceCall();
  const { state: direct } = useVoiceCall();
  const copy = useCallCopy();
  const lobby = useLobby(groupId);
  const room = state?.calls[groupId];
  if (!manager || !state || !room) return null;
  const joined = state.call?.id === room.id;
  const members = activeMembers(room);
  const mutedMembers = joined
    ? members.filter(m => m.userId !== manager.userId && state.video?.some(v => v.userId === m.userId && v.muted))
    : [];
  const anotherTab = !state.cleanupPending && isOpenElsewhere(room, manager.userId);
  return (
    <section
      className={`tr-call-chat-status tr-group-call-status ${joined ? 'is-joined' : 'is-invite'}`}
      aria-label={copy('Aktif grup görüşmesi', 'Active group call')}
    >
      <GroupCallIdentity room={room} />
      <div className="tr-group-call-who">
        <AvatarStack members={members} />
        <span className="tr-group-call-names" title={memberNames(members)}>
          {memberNames(members)}
        </span>
      </div>
      {mutedMembers.length > 0 && (
        <span className="tr-group-call-muted-list">
          {mutedMembers.map(m => (
            <MicrophoneStatus key={m.userId} muted name={m.name} />
          ))}
        </span>
      )}
      {joined ? (
        <div className="tr-group-call-actions">
          <OpenGroupCall room={room} />
          <GroupCallControls />
        </div>
      ) : (
        <button
          type="button"
          className="tr-call-open tr-call-join"
          disabled={
            !state.online ||
            !direct?.enabled ||
            state.busy ||
            Boolean(state.call) ||
            anotherTab ||
            direct.busy ||
            activeCall(direct.call)
          }
          onClick={() => (state.cleanupPending ? void manager.join(groupId) : lobby.open())}
        >
          {state.cleanupPending
            ? copy('Tekrar bağlan', 'Reconnect')
            : anotherTab
              ? copy('Başka sekmede açık', 'Open in another tab')
              : copy('Görüşmeye katıl', 'Join call')}
        </button>
      )}
      {lobby.element}
    </section>
  );
}
