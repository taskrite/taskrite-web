import React from 'react';
import type { CallDevice } from '../types';
import {
  cameraConstraints,
  cameraErrorMessage,
  microphoneErrorMessage,
  stopTracks,
  toCallDevices,
} from '../utils/webrtc/mediaDevices';

interface LobbyDevices {
  microphoneId: string;
  cameraId: string;
  cameraOn: boolean;
}

/**
 * Microphone and camera preview of the pre-call check. The streams never leave the dialog: `stop` ends them before
 * joining, and the call manager opens its own tracks.
 */
export function useLobbyPreview(initial: LobbyDevices) {
  const supported = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
  const [microphoneId, setMicrophoneId] = React.useState(initial.microphoneId);
  const [cameraId, setCameraId] = React.useState(initial.cameraId);
  const [cameraOn, setCameraOn] = React.useState(initial.cameraOn);
  const [microphone, setMicrophone] = React.useState<MediaStream | null>(null);
  const [camera, setCamera] = React.useState<MediaStream | null>(null);
  const [microphoneError, setMicrophoneError] = React.useState<string | null>(null);
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [devices, setDevices] = React.useState<CallDevice[]>([]);
  const streams = React.useRef<{ microphone: MediaStream | null; camera: MediaStream | null }>({
    microphone: null,
    camera: null,
  });

  const listDevices = React.useCallback(async () => {
    try {
      setDevices(toCallDevices((await navigator.mediaDevices?.enumerateDevices?.()) ?? []));
    } catch {
      setDevices([]);
    }
  }, []);

  // Microphone preview (also grants permission, which makes device labels readable).
  React.useEffect(() => {
    if (!supported) {
      setMicrophoneError('Sesli görüşme için HTTPS ve WebRTC destekleyen bir tarayıcı gerekir.');
      return;
    }
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia({ audio: microphoneId ? { deviceId: { exact: microphoneId } } : true, video: false })
      .then(stream => {
        if (cancelled) {
          stopTracks(stream);
          return;
        }
        stopTracks(streams.current.microphone);
        streams.current.microphone = stream;
        setMicrophone(stream);
        setMicrophoneError(null);
        void listDevices();
      })
      .catch(error => {
        if (cancelled) return;
        setMicrophoneError(
          microphoneErrorMessage(error) ?? 'Mikrofona erişilemedi. Tarayıcı izinlerini ve ses aygıtını kontrol edin.',
        );
        void listDevices();
      });
    return () => {
      cancelled = true;
    };
  }, [microphoneId, supported, listDevices]);

  // Camera preview only while the user asks for it.
  React.useEffect(() => {
    if (!cameraOn || !supported) {
      stopTracks(streams.current.camera);
      streams.current.camera = null;
      setCamera(null);
      return;
    }
    let cancelled = false;
    navigator.mediaDevices
      .getUserMedia(cameraConstraints(cameraId))
      .then(stream => {
        if (cancelled) {
          stopTracks(stream);
          return;
        }
        stopTracks(streams.current.camera);
        streams.current.camera = stream;
        setCamera(stream);
        setCameraError(null);
        void listDevices();
      })
      .catch(error => {
        if (cancelled) return;
        setCameraError(cameraErrorMessage(error));
        setCameraOn(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cameraOn, cameraId, supported, listDevices]);

  React.useEffect(() => {
    const held = streams.current;
    return () => {
      stopTracks(held.microphone);
      stopTracks(held.camera);
    };
  }, []);

  return {
    supported,
    devices,
    microphone,
    microphoneId,
    microphoneError,
    setMicrophoneId,
    camera,
    cameraId,
    cameraOn,
    cameraError,
    setCameraId,
    toggleCamera: () => {
      setCameraError(null);
      setCameraOn(on => !on);
    },
    stop: () => {
      stopTracks(streams.current.microphone);
      stopTracks(streams.current.camera);
      streams.current = { microphone: null, camera: null };
    },
  };
}
