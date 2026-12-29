import React from 'react';
import { createPortal } from 'react-dom';
import CloseRounded from '@/components/icons/material/CloseRounded';
import MicNoneRounded from '@/components/icons/material/MicNoneRounded';
import MicOffRounded from '@/components/icons/material/MicOffRounded';
import VideocamOutlined from '@/components/icons/material/VideocamOutlined';
import VideocamOffOutlined from '@/components/icons/material/VideocamOffOutlined';
import { useTheme } from '@/context/ThemeContext';
import { callErrorMessage } from '../utils/callAvailability';
import type { CallDevice } from '../types';
import { useCallCopy } from '../hooks/useCallCopy';
import { CallMedia } from './CallMedia';
import { useInputLevel } from '../hooks/groupCallHooks';
import { useLobbyPreview } from '../hooks/useLobbyPreview';

const METER_SEGMENTS = 12;

export interface LobbyChoice {
  microphoneId: string;
  cameraId: string;
  camera: boolean;
  muted: boolean;
}

/** `permission` is the start of the messages that the browser's permission settings can solve. */
function DeviceError({ message, permission }: { message: string | null; permission: string }) {
  const copy = useCallCopy();
  if (!message) return null;
  return (
    <p className="tr-call-lobby-error" role="alert">
      {callErrorMessage(message, copy('tr', 'en') === 'en')}{' '}
      {message.startsWith(permission) &&
        copy(
          'Adres çubuğundaki kilit simgesinden izin verip tekrar deneyin.',
          'Allow access from the lock icon in the address bar, then try again.',
        )}
    </p>
  );
}

function DeviceSelect({
  label,
  devices,
  value,
  onChange,
  disabled,
}: {
  label: string;
  devices: CallDevice[];
  value: string;
  onChange: (deviceId: string) => void;
  disabled: boolean;
}) {
  const copy = useCallCopy();
  return (
    <label>
      {label}
      <select value={value} onChange={event => onChange(event.target.value)} disabled={disabled}>
        <option value="">{copy('Sistem varsayılanı', 'System default')}</option>
        {devices.map((device, index) => (
          <option key={device.deviceId || index} value={device.deviceId}>
            {device.label || `${label} ${index + 1}`}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * Pre-call check shared by direct and group calls: pick devices, hear the microphone level, optionally preview the camera.
 * Preview streams are local to this dialog and stopped before joining; the call manager opens
 * its own tracks, so signaling and the relay path are exactly the same as a one-click join.
 */
export function CallLobby({
  title,
  eyebrow,
  primaryLabel,
  cameraOffText,
  initialMicrophoneId,
  initialCameraId,
  initialCamera = false,
  disabled,
  onJoin,
  onClose,
}: {
  title: string;
  eyebrow: string;
  primaryLabel: string;
  cameraOffText: string;
  initialMicrophoneId: string;
  initialCameraId: string;
  initialCamera?: boolean;
  disabled: boolean;
  onJoin: (choice: LobbyChoice) => void;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  const copy = useCallCopy();
  const preview = useLobbyPreview({
    microphoneId: initialMicrophoneId,
    cameraId: initialCameraId,
    cameraOn: initialCamera,
  });
  const { supported, camera, cameraOn } = preview;
  const [micMuted, setMicMuted] = React.useState(false);
  const dialog = React.useRef<HTMLDivElement>(null);
  const joinButton = React.useRef<HTMLButtonElement>(null);
  const level = useInputLevel(micMuted ? null : preview.microphone);

  React.useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    joinButton.current?.focus();
    return () => previous?.focus?.();
  }, []);

  const close = () => {
    preview.stop();
    onClose();
  };
  const join = () => {
    close();
    onJoin({
      microphoneId: preview.microphoneId,
      cameraId: preview.cameraId,
      camera: cameraOn && Boolean(camera),
      muted: micMuted,
    });
  };
  const keyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      close();
      return;
    }
    if (event.key !== 'Tab' || !dialog.current) return;
    const focusable = [...dialog.current.querySelectorAll<HTMLElement>('button:not(:disabled),select:not(:disabled)')];
    const first = focusable[0],
      last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  const lit = Math.round(level * METER_SEGMENTS);

  return createPortal(
    <div
      role="presentation"
      className={`tr-calls tr-call-lobby-backdrop ${theme === 'dark' ? 'tr-calls-dark' : ''}`}
      onMouseDown={event => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        ref={dialog}
        className="tr-call-lobby"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tr-call-lobby-title"
        onKeyDown={keyDown}
      >
        <header>
          <div>
            <p className="tr-call-eyebrow">{eyebrow}</p>
            <h2 id="tr-call-lobby-title">{title}</h2>
          </div>
          <button type="button" className="tr-call-lobby-close" aria-label={copy('Kapat', 'Close')} onClick={close}>
            <CloseRounded fontSize="small" />
          </button>
        </header>
        <div className="tr-call-lobby-preview">
          {camera ? (
            <CallMedia stream={camera} label={copy('Kamera önizlemeniz', 'Your camera preview')} local />
          ) : (
            <div className="tr-call-lobby-camera-off">
              <VideocamOffOutlined />
              <span>{cameraOffText}</span>
            </div>
          )}
          <div className="tr-call-lobby-toggles">
            <button
              type="button"
              aria-pressed={!micMuted}
              aria-label={
                micMuted ? copy('Mikrofonu aç', 'Unmute microphone') : copy('Mikrofonu kapat', 'Mute microphone')
              }
              onClick={() => setMicMuted(v => !v)}
              className={micMuted ? 'is-off' : ''}
            >
              {micMuted ? <MicOffRounded /> : <MicNoneRounded />}
            </button>
            <button
              type="button"
              aria-pressed={cameraOn}
              aria-label={cameraOn ? copy('Kamerayı kapat', 'Turn camera off') : copy('Kamerayı aç', 'Turn camera on')}
              disabled={!supported}
              onClick={preview.toggleCamera}
              className={cameraOn ? '' : 'is-off'}
            >
              {cameraOn ? <VideocamOutlined /> : <VideocamOffOutlined />}
            </button>
          </div>
        </div>
        {!preview.microphoneError && (
          <div
            className="tr-call-lobby-meter"
            role="meter"
            aria-label={copy('Mikrofon seviyesi', 'Microphone level')}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(level * 100)}
          >
            <span>
              {micMuted
                ? copy('Mikrofon kapalı', 'Microphone muted')
                : copy('Konuşun, çubuklar hareket etmeli', 'Speak: the bars should move')}
            </span>
            <div aria-hidden="true">
              {Array.from({ length: METER_SEGMENTS }, (_, index) => (
                <i key={index} data-on={index < lit || undefined} />
              ))}
            </div>
          </div>
        )}
        <DeviceError message={preview.microphoneError} permission="Mikrofon izni" />
        <DeviceError message={preview.cameraError} permission="Kamera izni" />
        <div className="tr-call-lobby-devices">
          <DeviceSelect
            label={copy('Mikrofon', 'Microphone')}
            devices={preview.devices.filter(device => device.kind === 'audioinput')}
            value={preview.microphoneId}
            onChange={preview.setMicrophoneId}
            disabled={!supported}
          />
          <DeviceSelect
            label={copy('Kamera', 'Camera')}
            devices={preview.devices.filter(device => device.kind === 'videoinput')}
            value={preview.cameraId}
            onChange={preview.setCameraId}
            disabled={!supported}
          />
        </div>
        <footer>
          <button type="button" className="tr-call-lobby-secondary" onClick={close}>
            {copy('Vazgeç', 'Cancel')}
          </button>
          <button ref={joinButton} type="button" className="tr-call-lobby-primary" disabled={disabled} onClick={join}>
            {primaryLabel}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
