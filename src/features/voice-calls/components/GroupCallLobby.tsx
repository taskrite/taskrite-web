import React from 'react';
import { useGroupVoiceCall } from '../context/voiceCallContexts';
import { useCallCopy } from '../hooks/useCallCopy';
import { CallLobby, type LobbyChoice } from './CallLobby';

/** Group entry point: the shared lobby, then join and apply the choices once the room is ours. */
export function GroupCallLobby({ groupId, title, onClose }: { groupId: number; title: string; onClose: () => void }) {
  const { manager, state } = useGroupVoiceCall();
  const copy = useCallCopy();
  const join = (choice: LobbyChoice) => {
    if (!manager) return;
    manager.setPreferredDevices?.({ microphone: choice.microphoneId, camera: choice.cameraId });
    void Promise.resolve(manager.join(groupId)).then(() => {
      const snapshot = manager.getSnapshot?.();
      if (snapshot?.call && choice.muted && !snapshot.muted) manager.toggleMute();
      if (snapshot?.call && choice.camera && !snapshot.localCamera) void manager.toggleCamera();
    });
  };
  return (
    <CallLobby
      title={title}
      eyebrow={copy('Görüşmeye katıl', 'Join call')}
      primaryLabel={copy('Katıl', 'Join')}
      cameraOffText={copy('Kamera kapalı · katıldığınızda kapalı başlar', 'Camera off · you will join with it off')}
      initialMicrophoneId={state?.microphoneDeviceId ?? ''}
      initialCameraId={state?.cameraDeviceId ?? ''}
      disabled={!manager || Boolean(state?.busy)}
      onJoin={join}
      onClose={onClose}
    />
  );
}
