import type { CallSignal, CallSnapshot } from '../../types';
import type { DirectCallContext } from './directCallContext';
import {
  callsSupported,
  cameraConstraints,
  microphoneConstraints,
  openPreferredDevice,
  releaseTracks,
  SCREEN_CONSTRAINTS,
  stopTracks,
  toCallDevices,
} from './mediaDevices';
import { limitVideoSender } from './peerConnection';
import { SerialQueue } from './serialQueue';
import { findTransceiver, type OfferedVideo } from './sessionDescription';

const CAMERA_FRAME_RATE = 30;
const CAMERA_LIMITS: Record<CallSnapshot['videoQuality'], Partial<RTCRtpEncodingParameters>> = {
  low: { maxBitrate: 350_000, maxFramerate: 15, scaleResolutionDownBy: 2 },
  auto: { maxBitrate: 1_200_000, maxFramerate: 30, scaleResolutionDownBy: 1 },
};
const SCREEN_LIMITS: Partial<RTCRtpEncodingParameters> = { maxBitrate: 1_500_000, maxFramerate: 15 };

const isPermissionDenied = (error: unknown) => error instanceof DOMException && error.name === 'NotAllowedError';

function cameraFailureMessage(error: unknown) {
  if (isPermissionDenied(error)) return 'Kamera izni verilmedi. Sesli görüşme devam ediyor.';
  if (error instanceof DOMException && error.name === 'NotFoundError')
    return 'Kamera bulunamadı. Sesli görüşme devam ediyor.';
  return 'Kamera açılamadı. Sesli görüşme devam ediyor.';
}

/** Owns this side's microphone, camera and shared screen, and the senders of the peer connection that carry them. */
export class DirectCallMedia {
  private microphone: MediaStream | null = null;
  private camera: MediaStream | null = null;
  private screen: MediaStream | null = null;
  /** Captures that are open but not in use yet; ending the call has to stop them too. */
  private pendingCameras = new Set<MediaStream>();
  private pendingMicrophones = new Set<MediaStream>();
  private microphoneSender: RTCRtpSender | null = null;
  private screenSender: RTCRtpSender | null = null;
  private cameraSlot: RTCRtpTransceiver | null = null;
  private cameraOperation = 0;
  private microphoneOperation = 0;
  private cameraWrites = new SerialQueue();
  /** Set by a video start or video answer: the camera turns on once the peer connection is up. */
  private cameraWanted = false;

  constructor(private context: DirectCallContext) {}

  private get session() {
    return this.context.session;
  }
  private get state() {
    return this.context.session.state;
  }
  private update(patch: Partial<CallSnapshot>) {
    this.context.session.update(patch);
  }

  get hasMicrophone() {
    return Boolean(this.microphone);
  }

  /** Opens the microphone for a call that is about to start. False when there is nothing to call with. */
  async acquireMicrophone(deviceId = '', muted = false): Promise<boolean> {
    if (!callsSupported()) {
      this.update({ error: 'Sesli arama için HTTPS ve WebRTC destekleyen bir tarayıcı gerekir.' });
      return false;
    }
    const isCurrent = this.session.guard();
    this.update({ busy: true, error: null });
    try {
      const stream = await openPreferredDevice(deviceId, microphoneConstraints);
      if (!isCurrent()) {
        stopTracks(stream);
        return false;
      }
      this.microphone = stream;
      stream.getAudioTracks().forEach(track => {
        track.enabled = !muted;
        track.onended = this.microphoneLost;
      });
      if (muted || deviceId) this.update({ muted, microphoneDeviceId: deviceId });
      return true;
    } catch (error) {
      if (!isCurrent()) return false;
      this.update({
        error: isPermissionDenied(error)
          ? 'Mikrofon izni verilmedi. Tarayıcı izinlerini kontrol edin.'
          : 'Mikrofona erişilemedi. Tarayıcı izinlerini ve ses aygıtını kontrol edin.',
      });
      return false;
    } finally {
      if (isCurrent()) this.update({ busy: false });
    }
  }
  private microphoneLost = () => this.context.fail('Mikrofon bağlantısı kesildi.');

  setMuted(muted: boolean) {
    this.microphone?.getAudioTracks().forEach(track => {
      track.enabled = !muted;
    });
    this.update({ muted });
  }
  async selectMicrophone(deviceId: string) {
    const sender = this.microphoneSender;
    const { microphoneBusy, enabled, online } = this.state;
    if (!sender || !this.microphone || microphoneBusy || !enabled || !online) return;
    const isCurrent = this.session.guard();
    const operation = ++this.microphoneOperation;
    this.update({ microphoneBusy: true, error: null });
    let captured: MediaStream | null = null;
    try {
      captured = await navigator.mediaDevices.getUserMedia(microphoneConstraints(deviceId));
      this.pendingMicrophones.add(captured);
      if (!isCurrent() || operation !== this.microphoneOperation) {
        stopTracks(captured);
        return;
      }
      const track = captured.getAudioTracks()[0];
      if (!track) throw new Error('No microphone track');
      track.enabled = false; // No unmuted capture during an asynchronous device replacement.
      await sender.replaceTrack(track);
      if (!isCurrent()) {
        stopTracks(captured);
        return;
      }
      track.enabled = !this.state.muted;
      this.releaseMicrophone();
      this.microphone = captured;
      track.onended = this.microphoneLost;
      this.update({ microphoneDeviceId: deviceId });
      void this.refreshDevices();
    } catch {
      stopTracks(captured);
      if (isCurrent()) this.update({ error: 'Mikrofon değiştirilemedi. Mevcut aygıt korunuyor.' });
    } finally {
      if (captured) this.pendingMicrophones.delete(captured);
      if (isCurrent()) this.update({ microphoneBusy: false });
    }
  }
  async refreshDevices() {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const isCurrent = this.session.guard();
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (isCurrent()) this.update({ devices: toCallDevices(devices) });
    } catch {
      if (isCurrent()) this.update({ error: 'Medya aygıtları listelenemedi.' });
    }
  }

  attachMicrophone(peer: RTCPeerConnection) {
    const { microphone } = this;
    if (microphone)
      for (const track of microphone.getAudioTracks()) this.microphoneSender = peer.addTrack(track, microphone);
  }
  /**
   * Reserves the screen and camera sections, so sharing later needs no new ones. Only the offerer does this:
   * remote offers cannot reuse unassociated slots created with addTransceiver on the answerer.
   */
  reserveVideoSlots(peer: RTCPeerConnection) {
    this.screenSender = peer.addTransceiver('video', { direction: 'sendrecv' }).sender;
    this.cameraSlot = peer.addTransceiver('video', { direction: 'inactive' });
  }
  /** The answering side finds its slots by the section ids of the offer. */
  bindOfferedSlots(peer: RTCPeerConnection, { mids, directions }: OfferedVideo) {
    const transceivers = peer.getTransceivers();
    const screen = findTransceiver(transceivers, mids[0]);
    const camera = findTransceiver(transceivers, mids[1]);
    if (screen && this.screenSender !== screen.sender) {
      this.screenSender = screen.sender;
      screen.direction = 'sendrecv';
    }
    if (camera) {
      this.cameraSlot = camera;
      // Re-evaluated on every offer: if the caller's camera offer arrives before its camera signal,
      // answering inactive would close the camera both ways, and only the caller may re-offer.
      const callerSendsCamera = directions[1] === 'sendrecv' || directions[1] === 'sendonly';
      camera.direction = this.state.cameraSupported || callerSendsCamera ? 'sendrecv' : 'inactive';
    }
  }
  isCameraSlot(transceiver: RTCRtpTransceiver) {
    return transceiver === this.cameraSlot || (transceiver?.mid != null && transceiver.mid === this.cameraSlot?.mid);
  }

  /** The other side's camera signal controls presentation only; it never starts a capture on its own. */
  receiveCameraSignal({ sdpMid, sharing }: CallSignal) {
    if (!this.cameraSlot || (sdpMid != null && sdpMid !== this.cameraSlot.mid)) return;
    this.update({ cameraSupported: true, remoteCameraEnabled: Boolean(sharing) });
    this.startWantedCamera();
    // The browser turns the direction change into negotiationneeded, on which only the caller offers.
    if (this.cameraSlot.direction !== 'sendrecv') this.cameraSlot.direction = 'sendrecv';
  }

  /** Repeats this side's media state after a (re)connect. */
  async announce() {
    if (!this.state.online) return;
    const isCurrent = this.session.guard();
    const { signals } = this.context;
    await signals.send({ kind: 'microphone', muted: this.state.muted }).catch(() => {});
    if (!isCurrent()) return;
    try {
      if (this.cameraSlot)
        await signals.send({ kind: 'camera', sharing: this.state.cameraEnabled, sdpMid: this.cameraSlot.mid });
    } catch {
      // Servers without camera support reject the signal: voice and screen sharing go on.
      if (isCurrent()) this.update({ cameraSupported: false });
    }
    if (isCurrent())
      await signals.send({ kind: 'screen', sharing: this.state.sharing }).catch(() => this.context.signalFailed());
  }

  setCameraWanted(wanted: boolean) {
    this.cameraWanted = wanted;
  }
  /** A video start or answer turns the camera on as soon as the peer can receive it (connected and camera-capable). */
  startWantedCamera() {
    if (!this.cameraWanted || this.state.connection !== 'connected' || !this.state.cameraSupported) return;
    this.cameraWanted = false;
    if (!this.camera && !this.state.cameraBusy) void this.toggleCamera();
  }
  async toggleCamera() {
    if (this.camera || this.state.cameraBusy) await this.stopCamera();
    else await this.captureCamera(this.state.cameraDeviceId);
  }
  async selectCamera(deviceId: string) {
    if (this.state.cameraBusy) return;
    if (this.camera) await this.captureCamera(deviceId);
    else this.update({ cameraDeviceId: deviceId });
  }
  async setVideoQuality(videoQuality: CallSnapshot['videoQuality']) {
    this.update({ videoQuality });
    await this.tuneCamera();
  }
  async tuneCamera() {
    if (this.camera && this.cameraSlot)
      await limitVideoSender(this.cameraSlot.sender, CAMERA_LIMITS[this.state.videoQuality]);
  }
  private async captureCamera(deviceId: string) {
    const slot = this.cameraSlot;
    const { cameraSupported, enabled, online, connection } = this.state;
    if (!slot || !cameraSupported || !enabled || !online || connection !== 'connected') return;
    const operation = ++this.cameraOperation;
    const inSameCall = this.session.guard();
    const isCurrent = () => inSameCall() && operation === this.cameraOperation;
    this.update({ cameraBusy: true, error: null });
    let captured: MediaStream | null = null;
    try {
      const stream = await navigator.mediaDevices.getUserMedia(cameraConstraints(deviceId, CAMERA_FRAME_RATE));
      captured = stream;
      this.pendingCameras.add(stream);
      if (!isCurrent()) {
        stopTracks(stream);
        return;
      }
      const track = stream.getVideoTracks()[0];
      if (!track) throw new Error('No camera track');
      track.contentHint = 'motion';
      await this.cameraWrites.run(async () => {
        if (isCurrent() && this.cameraSlot === slot) await slot.sender.replaceTrack(track);
      });
      if (!isCurrent()) {
        stopTracks(stream);
        return;
      }
      releaseTracks(this.camera);
      this.camera = stream;
      track.onended = () => {
        if (this.camera === stream) void this.stopCamera('Kamera bağlantısı kesildi. Sesli görüşme devam ediyor.');
      };
      this.update({ localCamera: stream, cameraEnabled: true, cameraDeviceId: deviceId });
      await this.tuneCamera();
      await this.context.signals.send({ kind: 'camera', sharing: true, sdpMid: slot.mid });
      void this.refreshDevices();
    } catch (error) {
      stopTracks(captured);
      if (!isCurrent()) return;
      if (this.camera === captured) await this.stopCamera();
      this.update({ error: cameraFailureMessage(error) });
    } finally {
      if (captured) this.pendingCameras.delete(captured);
      if (isCurrent()) this.update({ cameraBusy: false });
    }
  }
  private async stopCamera(error?: string) {
    const operation = ++this.cameraOperation;
    const isCurrent = this.session.guard();
    const slot = this.cameraSlot;
    releaseTracks(this.camera);
    this.camera = null;
    this.pendingCameras.forEach(stopTracks);
    this.update({ cameraEnabled: false, cameraBusy: false, localCamera: null, ...(error ? { error } : {}) });
    await this.cameraWrites
      .run(async () => {
        if (slot && this.cameraSlot === slot && operation === this.cameraOperation)
          await slot.sender.replaceTrack(null);
      })
      .catch(() => {});
    if (isCurrent() && this.state.cameraSupported)
      await this.context.signals.send({ kind: 'camera', sharing: false, sdpMid: slot?.mid }).catch(() => {});
  }

  async toggleScreen() {
    if (this.screen) {
      await this.stopScreen();
      return;
    }
    if (this.state.connection !== 'connected' || this.state.busy || !navigator.mediaDevices?.getDisplayMedia) return;
    const isCurrent = this.session.guard();
    this.update({ busy: true, error: null });
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia(SCREEN_CONSTRAINTS);
      if (!isCurrent() || !this.screenSender) {
        stopTracks(stream);
        return;
      }
      this.screen = stream;
      const track = stream.getVideoTracks()[0];
      track.contentHint = 'detail';
      track.onended = () => {
        void this.stopScreen();
      };
      await this.screenSender.replaceTrack(track);
      if (!isCurrent() || !this.screenSender) return;
      await limitVideoSender(this.screenSender, SCREEN_LIMITS);
      if (!isCurrent()) return;
      this.update({ sharing: true, localScreen: stream });
      await this.context.signals.send({ kind: 'screen', sharing: true });
    } catch (error) {
      if (!isCurrent()) return;
      await this.stopScreen();
      if (!isPermissionDenied(error)) this.update({ error: 'Ekran paylaşımı başlatılamadı.' });
    } finally {
      if (isCurrent()) this.update({ busy: false });
    }
  }
  private async stopScreen() {
    const isCurrent = this.session.guard();
    const { screen } = this;
    this.screen = null;
    releaseTracks(screen);
    await this.screenSender?.replaceTrack(null).catch(() => {});
    if (!isCurrent()) return;
    this.update({ sharing: false, localScreen: null });
    if (screen)
      await this.context.signals.send({ kind: 'screen', sharing: false }).catch(() => {
        if (isCurrent()) this.context.signalFailed();
      });
  }

  releaseMicrophone() {
    releaseTracks(this.microphone);
    this.microphone = null;
  }
  /** Stops every capture of the call, including those still being switched to, and forgets its senders. */
  release() {
    this.cameraOperation++;
    this.microphoneOperation++;
    this.cameraWanted = false;
    for (const stream of [this.camera, ...this.pendingCameras, ...this.pendingMicrophones, this.screen])
      releaseTracks(stream);
    this.releaseMicrophone();
    this.camera = null;
    this.screen = null;
    this.pendingCameras.clear();
    this.pendingMicrophones.clear();
    this.cameraSlot = null;
    this.microphoneSender = null;
    this.screenSender = null;
  }
}
