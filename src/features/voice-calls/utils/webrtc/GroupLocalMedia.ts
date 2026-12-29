import type { GroupCallSnapshot, VideoKind } from '../../types';
import type { CallSession } from './callSession';
import { saveDevicePreferences } from './devicePreferences';
import type { GroupPeerMesh } from './GroupPeerMesh';
import {
  cameraConstraints,
  cameraErrorMessage,
  mediaErrorName,
  microphoneConstraints,
  openPreferredDevice,
  releaseTracks,
  SCREEN_CONSTRAINTS,
  stopTracks,
  toCallDevices,
} from './mediaDevices';
import { SerialQueue } from './serialQueue';

const CAMERA_FRAME_RATE = 24;

const busyPatch = (kind: VideoKind, busy: boolean): Partial<GroupCallSnapshot> =>
  kind === 'camera' ? { cameraBusy: busy } : { screenBusy: busy };
const streamPatch = (kind: VideoKind, stream: MediaStream | null): Partial<GroupCallSnapshot> =>
  kind === 'camera' ? { localCamera: stream } : { localScreen: stream };

function captureErrorMessage(kind: VideoKind, error: unknown) {
  if (kind === 'camera') return cameraErrorMessage(error);
  return mediaErrorName(error) === 'NotAllowedError'
    ? 'Ekran paylaşımı iptal edildi. Sesli görüşme devam ediyor.'
    : 'Ekran paylaşılamadı. Sesli görüşme devam ediyor.';
}

/** Owns this member's microphone, camera and shared screen: opening, switching and stopping the tracks. */
export class GroupLocalMedia {
  microphone: MediaStream | null = null;
  /** Counts starts and stops per source, so a capture that was cancelled meanwhile stops itself. */
  private operations: Record<VideoKind, number> = { camera: 0, screen: 0 };
  private writes: Record<VideoKind, SerialQueue> = { camera: new SerialQueue(), screen: new SerialQueue() };

  constructor(
    private session: CallSession<GroupCallSnapshot>,
    private mesh: GroupPeerMesh,
    private onMicrophoneLost: () => void,
  ) {}

  openMicrophone(): Promise<MediaStream> {
    return openPreferredDevice(this.session.state.microphoneDeviceId, microphoneConstraints, () =>
      this.setPreferredDevices({ microphone: '' }),
    );
  }
  adoptMicrophone(stream: MediaStream) {
    this.microphone = stream;
    this.session.update({ localMicrophone: stream });
    stream.getAudioTracks().forEach(track => {
      track.onended = this.onMicrophoneLost;
    });
  }
  toggleMute() {
    if (!this.microphone) return;
    const muted = !this.session.state.muted;
    this.microphone.getAudioTracks().forEach(track => {
      track.enabled = !muted;
    });
    this.session.update({ muted });
    this.mesh.broadcast({ kind: 'microphone', muted });
  }

  /** Device choice is remembered locally; it never touches signaling or relay configuration. */
  setPreferredDevices(choice: { camera?: string; microphone?: string }) {
    const next = {
      cameraDeviceId: choice.camera ?? this.session.state.cameraDeviceId ?? '',
      microphoneDeviceId: choice.microphone ?? this.session.state.microphoneDeviceId ?? '',
    };
    saveDevicePreferences(next);
    this.session.update(next);
  }
  async refreshDevices() {
    try {
      const devices = (await navigator.mediaDevices?.enumerateDevices?.()) ?? [];
      this.session.update({ devices: toCallDevices(devices) });
    } catch {
      this.session.update({ error: 'Medya aygıtları listelenemedi.' });
    }
  }

  /** Swaps the outgoing audio track on every peer with replaceTrack: no renegotiation, same relay path. */
  async selectMicrophone(deviceId: string) {
    this.setPreferredDevices({ microphone: deviceId });
    const current = this.microphone;
    if (!current || !this.session.state.call) return;
    const isCurrent = this.session.guard();
    let next: MediaStream | null = null;
    try {
      next = await navigator.mediaDevices.getUserMedia(microphoneConstraints(deviceId));
      const track = next.getAudioTracks()[0];
      if (!track) throw new Error('No audio track');
      if (!isCurrent() || this.microphone !== current) {
        stopTracks(next);
        return;
      }
      track.enabled = !this.session.state.muted;
      await this.mesh.replaceMicrophone(track);
      this.microphone = next;
      track.onended = this.onMicrophoneLost;
      releaseTracks(current);
      this.session.update({ localMicrophone: next });
    } catch {
      if (next && next !== this.microphone) stopTracks(next);
      if (isCurrent()) this.session.update({ error: 'Mikrofon değiştirilemedi. Mevcut aygıt korunuyor.' });
    }
  }
  async selectCamera(deviceId: string) {
    this.setPreferredDevices({ camera: deviceId });
    if (!this.session.state.localCamera || this.session.state.cameraBusy) return;
    await this.stopVideo('camera');
    await this.startVideo('camera');
  }

  async toggleVideo(kind: VideoKind) {
    const { cameraBusy, screenBusy } = this.session.state;
    const busy = kind === 'camera' ? cameraBusy : screenBusy;
    if (this.localVideo(kind) || busy) await this.stopVideo(kind);
    else await this.startVideo(kind);
  }

  releaseVideo() {
    this.operations.camera++;
    this.operations.screen++;
    releaseTracks(this.session.state.localCamera);
    releaseTracks(this.session.state.localScreen);
  }
  releaseMicrophone() {
    releaseTracks(this.microphone);
    this.microphone = null;
  }

  private localVideo(kind: VideoKind) {
    return kind === 'camera' ? this.session.state.localCamera : this.session.state.localScreen;
  }
  private openVideo(kind: VideoKind): Promise<MediaStream> {
    if (kind === 'screen') return navigator.mediaDevices.getDisplayMedia(SCREEN_CONSTRAINTS);
    return openPreferredDevice(
      this.session.state.cameraDeviceId,
      deviceId => cameraConstraints(deviceId, CAMERA_FRAME_RATE),
      () => this.setPreferredDevices({ camera: '' }),
    );
  }
  private async startVideo(kind: VideoKind) {
    const { call, online, busy } = this.session.state;
    if (!call?.owned || !online || busy) return;
    if (kind === 'screen' && !navigator.mediaDevices?.getDisplayMedia) {
      this.session.update({ error: 'Bu tarayıcı ekran paylaşımını desteklemiyor.' });
      return;
    }
    const inSameCall = this.session.guard();
    const operation = ++this.operations[kind];
    const isCurrent = () => inSameCall() && operation === this.operations[kind];
    this.session.update({ ...busyPatch(kind, true), error: null });
    let stream: MediaStream | null = null;
    try {
      stream = await this.openVideo(kind);
      if (!isCurrent()) {
        stopTracks(stream);
        return;
      }
      const track = stream.getVideoTracks()[0];
      if (!track) throw new Error('No video track');
      track.contentHint = kind === 'camera' ? 'motion' : 'detail';
      track.onended = () => {
        if (this.localVideo(kind) === stream) void this.stopVideo(kind);
      };
      this.session.update(streamPatch(kind, stream));
      await this.publishVideo(kind);
      if (isCurrent()) await this.mesh.broadcastMedia();
    } catch (error) {
      releaseTracks(stream);
      if (!isCurrent()) return;
      if (this.localVideo(kind) === stream) await this.stopVideo(kind);
      this.session.update({ error: captureErrorMessage(kind, error) });
    } finally {
      if (isCurrent()) this.session.update(busyPatch(kind, false));
    }
  }
  private async stopVideo(kind: VideoKind) {
    ++this.operations[kind];
    const isCurrent = this.session.guard();
    releaseTracks(this.localVideo(kind));
    this.session.update({ ...streamPatch(kind, null), ...busyPatch(kind, false) });
    await this.publishVideo(kind);
    if (isCurrent()) await this.mesh.broadcastMedia();
  }
  /** Track replacements of one source are applied in the order the user asked for them. */
  private publishVideo(kind: VideoKind) {
    const isCurrent = this.session.guard();
    return this.writes[kind].run(async () => {
      if (isCurrent()) await this.mesh.replaceVideo(kind);
    });
  }
}
