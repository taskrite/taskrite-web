import React, { useCallback, useEffect, useRef, useState } from 'react';
import MicNoneRounded from '@/components/icons/material/MicNoneRounded';
import MicOffRounded from '@/components/icons/material/MicOffRounded';
import CallEndRounded from '@/components/icons/material/CallEndRounded';
import ChatBubbleOutlineRounded from '@/components/icons/material/ChatBubbleOutlineRounded';
import VideocamOutlined from '@/components/icons/material/VideocamOutlined';
import VideocamOffOutlined from '@/components/icons/material/VideocamOffOutlined';
import PresentToAllRounded from '@/components/icons/material/PresentToAllRounded';
import StopScreenShareRounded from '@/components/icons/material/StopScreenShareRounded';
import ExpandLessRounded from '@/components/icons/material/ExpandLessRounded';
import PeopleAltOutlined from '@/components/icons/material/PeopleAltOutlined';
import CheckRounded from '@/components/icons/material/CheckRounded';
import { useGroupVoiceCall } from '../context/voiceCallContexts';
import { useCallCopy } from '../hooks/useCallCopy';
import { usePopoverDismiss } from '../hooks/usePopoverDismiss';
import type { CallDevice } from '../types';

export type CallSidePanel = 'people' | 'chat';

/** Device picker attached to the microphone and camera buttons of the full control bar. */
function DeviceMenu({ kind, onClose }: { kind: CallDevice['kind']; onClose: () => void }) {
  const { manager, state } = useGroupVoiceCall();
  const copy = useCallCopy();
  const menu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void manager?.refreshDevices?.();
  }, [manager]);
  usePopoverDismiss(true, () => menu.current?.parentElement, onClose);
  if (!manager || !state) return null;
  const selected = kind === 'audioinput' ? (state.microphoneDeviceId ?? '') : (state.cameraDeviceId ?? '');
  const choose = (deviceId: string) => {
    onClose();
    void (kind === 'audioinput' ? manager.selectMicrophone(deviceId) : manager.selectCamera(deviceId));
  };
  const devices = (state.devices ?? []).filter(device => device.kind === kind);
  const noun = kind === 'audioinput' ? copy('Mikrofon', 'Microphone') : copy('Kamera', 'Camera');
  const options = [
    { deviceId: '', label: copy('Sistem varsayılanı', 'System default') },
    ...devices.map((device, index) => ({ deviceId: device.deviceId, label: device.label || `${noun} ${index + 1}` })),
  ];
  return (
    <div
      ref={menu}
      className="tr-call-device-popover"
      role="menu"
      aria-label={
        kind === 'audioinput'
          ? copy('Mikrofon seçimi', 'Microphone selection')
          : copy('Kamera seçimi', 'Camera selection')
      }
    >
      <p>{noun}</p>
      {options.map(option => (
        <button
          key={option.deviceId || 'default'}
          type="button"
          role="menuitemradio"
          aria-checked={selected === option.deviceId}
          onClick={() => choose(option.deviceId)}
        >
          <span>{option.label}</span>
          {selected === option.deviceId && <CheckRounded fontSize="small" />}
        </button>
      ))}
    </div>
  );
}

export function GroupCallControls({
  variant = 'compact',
  panel,
  onPanel,
}: {
  variant?: 'compact' | 'bar';
  panel?: CallSidePanel | null;
  onPanel?: (panel: CallSidePanel) => void;
}) {
  const { manager, state } = useGroupVoiceCall();
  const copy = useCallCopy();
  const [menu, setMenu] = useState<CallDevice['kind'] | null>(null);
  const closeMenu = useCallback(() => setMenu(null), []);
  if (!manager || !state?.call) return null;
  const bar = variant === 'bar';
  const mute = state.muted ? copy('Mikrofonu aç', 'Unmute microphone') : copy('Mikrofonu kapat', 'Mute microphone');
  const camera = state.cameraBusy
    ? copy('Kamera açmayı iptal et', 'Cancel camera activation')
    : state.localCamera
      ? copy('Kamerayı kapat', 'Turn camera off')
      : copy('Kamerayı aç', 'Turn camera on');
  const screen = state.screenBusy
    ? copy('Ekran paylaşmayı iptal et', 'Cancel screen sharing')
    : state.localScreen
      ? copy('Paylaşımı durdur', 'Stop sharing')
      : copy('Ekran paylaş', 'Share screen');
  const leave = copy('Görüşmeden ayrıl', 'Leave call');
  const cameraDisabled = !state.localCamera && !state.cameraBusy && (!state.online || state.busy);
  const screenDisabled =
    !state.localScreen &&
    !state.screenBusy &&
    (!state.online || state.busy || !navigator.mediaDevices?.getDisplayMedia);
  const label = (text: string) => (bar ? <span className="tr-call-control-label">{text}</span> : null);
  const shortcut = (title: string, key: string) => (bar ? `${title} (${key})` : title);
  const deviceToggle = (kind: CallDevice['kind'], name: string) =>
    bar ? (
      <button
        type="button"
        className="tr-call-device-toggle"
        aria-haspopup="menu"
        aria-expanded={menu === kind}
        aria-label={name}
        title={name}
        onClick={() => setMenu(current => (current === kind ? null : kind))}
      >
        <ExpandLessRounded fontSize="small" />
      </button>
    ) : null;
  return (
    <div
      className={`tr-call-controls tr-group-call-controls ${bar ? 'tr-call-control-bar' : ''}`}
      role={bar ? 'toolbar' : undefined}
      aria-label={bar ? copy('Görüşme kontrolleri', 'Call controls') : undefined}
    >
      <div className="tr-call-control-group">
        <span className="tr-call-control-split">
          <button
            type="button"
            className={state.muted ? 'is-active is-off' : ''}
            aria-label={mute}
            title={shortcut(mute, 'M')}
            aria-pressed={state.muted}
            onClick={manager.toggleMute}
          >
            {state.muted ? <MicOffRounded /> : <MicNoneRounded />}
            {label(state.muted ? copy('Sessizde', 'Muted') : copy('Mikrofon', 'Mic'))}
          </button>
          {deviceToggle('audioinput', copy('Mikrofon aygıtını seç', 'Choose microphone'))}
          {menu === 'audioinput' && <DeviceMenu kind="audioinput" onClose={closeMenu} />}
        </span>
        <span className="tr-call-control-split">
          <button
            type="button"
            className={state.localCamera ? 'is-active' : bar ? 'is-off' : ''}
            aria-label={camera}
            title={shortcut(camera, 'V')}
            aria-pressed={Boolean(state.localCamera)}
            disabled={cameraDisabled}
            onClick={() => void manager.toggleCamera()}
          >
            {state.localCamera ? <VideocamOutlined /> : <VideocamOffOutlined />}
            {label(copy('Kamera', 'Camera'))}
          </button>
          {deviceToggle('videoinput', copy('Kamera aygıtını seç', 'Choose camera'))}
          {menu === 'videoinput' && <DeviceMenu kind="videoinput" onClose={closeMenu} />}
        </span>
        <button
          type="button"
          className={state.localScreen ? 'is-active' : ''}
          aria-label={screen}
          title={screen}
          aria-pressed={Boolean(state.localScreen)}
          disabled={screenDisabled}
          onClick={() => void manager.toggleScreen()}
        >
          {state.localScreen ? <StopScreenShareRounded /> : <PresentToAllRounded />}
          {label(state.localScreen ? copy('Durdur', 'Stop') : copy('Paylaş', 'Share'))}
        </button>
        {bar && (
          <button
            type="button"
            className={`tr-call-hand ${state.handRaised ? 'is-active' : ''}`}
            aria-label={state.handRaised ? copy('Eli indir', 'Lower hand') : copy('El kaldır', 'Raise hand')}
            title={shortcut(state.handRaised ? copy('Eli indir', 'Lower hand') : copy('El kaldır', 'Raise hand'), 'H')}
            aria-pressed={Boolean(state.handRaised)}
            onClick={manager.toggleHand}
          >
            <span className="tr-call-hand-icon" aria-hidden="true">
              ✋
            </span>
            {label(state.handRaised ? copy('İndir', 'Lower') : copy('El kaldır', 'Raise'))}
          </button>
        )}
      </div>
      {bar && onPanel && (
        <div className="tr-call-control-group">
          <button
            type="button"
            aria-pressed={panel === 'people'}
            aria-label={copy('Katılımcılar', 'Participants')}
            title={copy('Katılımcılar', 'Participants')}
            onClick={() => onPanel('people')}
          >
            <PeopleAltOutlined />
            {label(copy('Kişiler', 'People'))}
          </button>
          <button
            type="button"
            aria-pressed={panel === 'chat'}
            aria-label={copy('Sohbet', 'Chat')}
            title={copy('Sohbet', 'Chat')}
            onClick={() => onPanel('chat')}
          >
            <ChatBubbleOutlineRounded />
            {label(copy('Sohbet', 'Chat'))}
          </button>
        </div>
      )}
      <button
        type="button"
        className="tr-call-hangup"
        aria-label={leave}
        title={bar ? `${leave} · ${copy('Diğer katılımcılar görüşmeye devam eder', 'Others can keep talking')}` : leave}
        onClick={() => void manager.leave()}
      >
        <CallEndRounded />
        {label(copy('Ayrıl', 'Leave'))}
      </button>
    </div>
  );
}
