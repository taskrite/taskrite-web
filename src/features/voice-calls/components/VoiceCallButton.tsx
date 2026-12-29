import React, { useCallback, useRef, useState } from 'react';
import PhoneOutlined from '@/components/icons/material/PhoneOutlined';
import VideocamOutlined from '@/components/icons/material/VideocamOutlined';
import KeyboardArrowDownRounded from '@/components/icons/material/KeyboardArrowDownRounded';
import { useGroupVoiceCall, useVoiceCall } from '../context/voiceCallContexts';
import { useCallConversationName } from '../hooks/groupCallHooks';
import { useCallCopy } from '../hooks/useCallCopy';
import { usePopoverDismiss } from '../hooks/usePopoverDismiss';
import { activeCall } from '../types';
import { availabilityMessage } from '../utils/callAvailability';
import { CallLobby, type LobbyChoice } from './CallLobby';
import { GroupVoiceCallButton } from './GroupCallEntry';

export function VoiceCallButton({ groupId, isGroup }: { groupId: number; isGroup: boolean }) {
  const { state } = useVoiceCall();
  const copy = useCallCopy();
  const { state: groupState } = useGroupVoiceCall();
  const [menu, setMenu] = useState(false);
  const [lobby, setLobby] = useState<null | { video: boolean }>(null);
  const box = useRef<HTMLSpanElement>(null);
  const closeMenu = useCallback(() => setMenu(false), []);
  usePopoverDismiss(menu, () => box.current, closeMenu);
  if (isGroup) return <GroupVoiceCallButton groupId={groupId} />;
  const unavailableTitle = () =>
    state?.availability
      ? availabilityMessage(state.availability.reason, copy('tr', 'en') === 'en')
      : copy('Sesli arama kullanılamıyor', 'Voice calling unavailable');
  const title = state?.enabled ? copy('Sesli arama başlat', 'Start voice call') : unavailableTitle();
  const disabled =
    !state?.enabled ||
    !state.online ||
    state.busy ||
    activeCall(state.call) ||
    Boolean(groupState?.call) ||
    groupState?.busy;
  /* Every start goes through the same pre-call check as group calls; the menu only presets the camera. */
  const start = (video: boolean) => {
    setMenu(false);
    setLobby({ video });
  };
  /* One call button with a choice: the main part starts a voice call, the arrow offers a video call. */
  return (
    <span className="tr-call-launch-split" ref={box}>
      <button
        type="button"
        className="tr-call-launch"
        aria-label={title}
        title={title}
        disabled={disabled}
        onClick={() => start(false)}
      >
        <PhoneOutlined fontSize="small" />
        <span className="tr-call-launch-label">{copy('Ara', 'Call')}</span>
      </button>
      <button
        type="button"
        className="tr-call-launch tr-call-launch-more"
        aria-label={copy('Arama seçenekleri', 'Call options')}
        title={copy('Arama seçenekleri', 'Call options')}
        aria-haspopup="menu"
        aria-expanded={menu}
        disabled={disabled}
        onClick={() => setMenu(v => !v)}
      >
        <KeyboardArrowDownRounded fontSize="small" />
      </button>
      {menu && (
        <div className="tr-call-launch-menu" role="menu" aria-label={copy('Arama seçenekleri', 'Call options')}>
          <button type="button" role="menuitem" onClick={() => start(false)}>
            <PhoneOutlined fontSize="small" />
            {copy('Sesli arama', 'Voice call')}
          </button>
          <button type="button" role="menuitem" onClick={() => start(true)}>
            <VideocamOutlined fontSize="small" />
            {copy('Görüntülü arama', 'Video call')}
          </button>
        </div>
      )}
      {lobby && <DirectCallLobby groupId={groupId} video={lobby.video} onClose={() => setLobby(null)} />}
    </span>
  );
}

function DirectCallLobby({ groupId, video, onClose }: { groupId: number; video: boolean; onClose: () => void }) {
  const { manager, state } = useVoiceCall();
  const copy = useCallCopy();
  const name = useCallConversationName(manager?.productId, groupId, manager?.userId);
  const call = (choice: LobbyChoice) =>
    void manager?.start(groupId, {
      video: choice.camera,
      microphoneDeviceId: choice.microphoneId,
      cameraDeviceId: choice.cameraId,
      muted: choice.muted,
    });
  return (
    <CallLobby
      title={name || copy('Birebir görüşme', 'Direct call')}
      eyebrow={video ? copy('Görüntülü arama', 'Video call') : copy('Sesli arama', 'Voice call')}
      primaryLabel={copy('Ara', 'Call')}
      cameraOffText={copy('Kamera kapalı · arama sesli başlar', 'Camera off · the call starts with audio only')}
      initialMicrophoneId={state?.microphoneDeviceId ?? ''}
      initialCameraId={state?.cameraDeviceId ?? ''}
      initialCamera={video}
      disabled={!manager || !state?.enabled || !state.online || Boolean(state.busy)}
      onJoin={call}
      onClose={onClose}
    />
  );
}
