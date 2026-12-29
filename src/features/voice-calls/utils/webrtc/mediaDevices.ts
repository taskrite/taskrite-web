import type { CallDevice } from '../../types';

export const SCREEN_CONSTRAINTS = {
  audio: false,
  video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 15, max: 15 } },
} satisfies DisplayMediaStreamOptions;

const exactDevice = (deviceId?: string): MediaTrackConstraints => (deviceId ? { deviceId: { exact: deviceId } } : {});

export const microphoneConstraints = (deviceId?: string): MediaStreamConstraints => ({
  audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, ...exactDevice(deviceId) },
  video: false,
});

export const cameraConstraints = (deviceId?: string, frameRate?: number): MediaStreamConstraints => ({
  audio: false,
  video: {
    width: { ideal: 1280 },
    height: { ideal: 720 },
    ...(frameRate ? { frameRate: { ideal: frameRate, max: frameRate } } : {}),
    ...exactDevice(deviceId),
  },
});

/** Calls need a secure context, device access and WebRTC. */
export const callsSupported = () =>
  window.isSecureContext && Boolean(navigator.mediaDevices?.getUserMedia) && typeof RTCPeerConnection !== 'undefined';

export const toCallDevices = (devices: MediaDeviceInfo[]): CallDevice[] =>
  devices.flatMap(({ deviceId, kind, label }) =>
    kind === 'audioinput' || kind === 'videoinput' ? [{ deviceId, kind, label }] : [],
  );

export const stopTracks = (stream: MediaStream | null | undefined) =>
  stream?.getTracks().forEach(track => track.stop());

/** Stops a stream that was in use: its `ended` handlers must not report the stop as a lost device. */
export const releaseTracks = (stream: MediaStream | null | undefined) =>
  stream?.getTracks().forEach(track => {
    track.onended = null;
    track.stop();
  });

export const mediaErrorName = (error: unknown) =>
  error instanceof DOMException || error instanceof Error ? error.name : '';

/** A remembered device that was unplugged must not block joining: callers retry with the default. */
const isMissingDevice = (error: unknown) => ['OverconstrainedError', 'NotFoundError'].includes(mediaErrorName(error));

/** Opens the chosen device, or the system default when the remembered one is no longer plugged in. */
export async function openPreferredDevice(
  deviceId: string | undefined,
  constraints: (deviceId?: string) => MediaStreamConstraints,
  onMissing?: () => void,
): Promise<MediaStream> {
  try {
    return await navigator.mediaDevices.getUserMedia(constraints(deviceId));
  } catch (error) {
    if (!deviceId || !isMissingDevice(error)) throw error;
    onMissing?.();
    return navigator.mediaDevices.getUserMedia(constraints());
  }
}

/** Null when the failure has nothing to do with the microphone. */
export function microphoneErrorMessage(error: unknown): string | null {
  const name = mediaErrorName(error);
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Mikrofon izni verilmedi. Tarayıcı izinlerini kontrol edin.';
  if (['NotFoundError', 'NotReadableError', 'OverconstrainedError', 'AbortError'].includes(name))
    return 'Mikrofona erişilemedi. Tarayıcı izinlerini ve ses aygıtını kontrol edin.';
  return null;
}

export function cameraErrorMessage(error: unknown): string {
  const name = mediaErrorName(error);
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Kamera izni verilmedi. Sesli görüşme devam ediyor.';
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return 'Kamera bulunamadı. Sesli görüşme devam ediyor.';
  if (name === 'NotReadableError' || name === 'AbortError')
    return 'Kamera başka bir uygulama tarafından kullanılıyor olabilir. Sesli görüşme devam ediyor.';
  return 'Kamera açılamadı. Sesli görüşme devam ediyor.';
}
