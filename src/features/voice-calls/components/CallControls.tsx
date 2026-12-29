import React from 'react';
import MicNoneRounded from '@/components/icons/material/MicNoneRounded';
import MicOffRounded from '@/components/icons/material/MicOffRounded';
import VideocamOutlined from '@/components/icons/material/VideocamOutlined';
import VideocamOffOutlined from '@/components/icons/material/VideocamOffOutlined';
import PresentToAllRounded from '@/components/icons/material/PresentToAllRounded';
import StopScreenShareRounded from '@/components/icons/material/StopScreenShareRounded';
import CallEndRounded from '@/components/icons/material/CallEndRounded';
import SettingsOutlined from '@/components/icons/material/SettingsOutlined';
import { useVoiceCall } from '../context/voiceCallContexts';
import { useCallCopy } from '../hooks/useCallCopy';

/** `bar`: the call page's labelled control bar (same look as the group call bar). */
export function CallControls({ compact = false, bar = false }: { compact?: boolean; bar?: boolean }) {
  const { manager, state } = useVoiceCall();
  const copy = useCallCopy();
  if (!manager || !state) return null;
  const cameraDisabled =
    !state.cameraEnabled &&
    !state.cameraBusy &&
    (state.connection !== 'connected' || !state.cameraSupported || !state.online || !state.enabled);
  const actions = [
    {
      id: 'microphone',
      short: state.muted ? copy('Sessizde', 'Muted') : copy('Mikrofon', 'Mic'),
      label: state.muted ? copy('Mikrofonu aç', 'Unmute microphone') : copy('Mikrofonu kapat', 'Mute microphone'),
      active: state.muted,
      icon: state.muted ? <MicOffRounded /> : <MicNoneRounded />,
      run: manager.toggleMute,
      disabled: false,
    },
    {
      id: 'camera',
      short: copy('Kamera', 'Camera'),
      label: state.cameraBusy
        ? copy('Kamera açmayı iptal et', 'Cancel camera activation')
        : state.cameraEnabled
          ? copy('Kamerayı kapat', 'Turn camera off')
          : copy('Kamerayı aç', 'Turn camera on'),
      active: state.cameraEnabled,
      icon: state.cameraEnabled ? <VideocamOutlined /> : <VideocamOffOutlined />,
      run: () => void manager.toggleCamera(),
      disabled: cameraDisabled,
    },
    ...(!compact || state.sharing
      ? [
          {
            id: 'screen',
            short: state.sharing ? copy('Durdur', 'Stop') : copy('Paylaş', 'Share'),
            label: state.sharing ? copy('Paylaşımı durdur', 'Stop sharing') : copy('Ekran paylaş', 'Share screen'),
            active: state.sharing,
            icon: state.sharing ? <StopScreenShareRounded /> : <PresentToAllRounded />,
            run: () => void manager.toggleScreen(),
            disabled:
              !state.sharing &&
              (state.connection !== 'connected' ||
                state.busy ||
                !state.online ||
                !navigator.mediaDevices?.getDisplayMedia),
          },
        ]
      : []),
  ];
  return (
    <div
      className={`tr-call-controls ${bar ? 'tr-call-control-bar tr-call-control-bar-static' : ''}`}
      role={bar ? 'toolbar' : undefined}
      aria-label={bar ? copy('Görüşme kontrolleri', 'Call controls') : undefined}
    >
      {actions.map(a => (
        <button
          key={a.id}
          type="button"
          title={
            a.disabled && a.id === 'camera'
              ? copy(
                  'Karşı tarafın kamera desteği ve bağlantı hazır olmalı',
                  'Camera support and connection must be ready',
                )
              : a.label
          }
          aria-label={a.label}
          aria-pressed={a.active}
          disabled={a.disabled}
          className={a.active ? (a.id === 'microphone' ? 'is-active is-off' : 'is-active') : ''}
          onClick={a.run}
        >
          {a.icon}
          {bar && <span className="tr-call-control-label">{a.short}</span>}
        </button>
      ))}
      {!compact && (
        <details
          className="tr-call-device-menu"
          onToggle={event => {
            if (event.currentTarget.open) void manager.refreshDevices();
          }}
        >
          <summary
            title={copy('Aygıtlar ve kalite', 'Devices and quality')}
            aria-label={copy('Aygıtlar ve kalite', 'Devices and quality')}
          >
            <SettingsOutlined />
            {bar && <span className="tr-call-control-label">{copy('Ayarlar', 'Settings')}</span>}
          </summary>
          <div className="tr-call-device-options">
            <label>
              {copy('Mikrofon', 'Microphone')}
              <select
                aria-label={copy('Mikrofon aygıtı', 'Microphone device')}
                value={state.microphoneDeviceId}
                disabled={state.microphoneBusy || state.connection !== 'connected'}
                onChange={e => void manager.selectMicrophone(e.target.value)}
              >
                <option value="">{copy('Varsayılan', 'Default')}</option>
                {state.devices
                  .filter(d => d.kind === 'audioinput')
                  .map((d, i) => (
                    <option key={d.deviceId || i} value={d.deviceId}>
                      {d.label || `${copy('Mikrofon', 'Microphone')} ${i + 1}`}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              {copy('Kamera', 'Camera')}
              <select
                aria-label={copy('Kamera aygıtı', 'Camera device')}
                value={state.cameraDeviceId}
                disabled={state.cameraBusy}
                onChange={e => void manager.selectCamera(e.target.value)}
              >
                <option value="">{copy('Varsayılan', 'Default')}</option>
                {state.devices
                  .filter(d => d.kind === 'videoinput')
                  .map((d, i) => (
                    <option key={d.deviceId || i} value={d.deviceId}>
                      {d.label || `${copy('Kamera', 'Camera')} ${i + 1}`}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              {copy('Video kalitesi', 'Video quality')}
              <select
                aria-label={copy('Video kalitesi', 'Video quality')}
                value={state.videoQuality}
                onChange={e => void manager.setVideoQuality(e.target.value === 'low' ? 'low' : 'auto')}
              >
                <option value="auto">{copy('Otomatik · 720p’ye kadar', 'Automatic · up to 720p')}</option>
                <option value="low">{copy('Düşük bant genişliği · 360p hedefi', 'Low bandwidth · 360p target')}</option>
              </select>
            </label>
            <p>{copy('Kamera yalnızca açma işleminizle etkinleşir.', 'Camera activates only when you turn it on.')}</p>
            <button type="button" onClick={() => void manager.refreshDevices()}>
              {copy('Aygıtları yenile', 'Refresh devices')}
            </button>
          </div>
        </details>
      )}
      <button
        type="button"
        className="tr-call-hangup"
        aria-label={copy('Aramayı bitir', 'End call')}
        title={copy('Aramayı bitir', 'End call')}
        onClick={() => void manager.end()}
      >
        <CallEndRounded />
        {bar && <span className="tr-call-control-label">{copy('Bitir', 'End')}</span>}
      </button>
    </div>
  );
}
