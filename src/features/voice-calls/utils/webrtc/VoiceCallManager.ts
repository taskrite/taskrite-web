import { activeCall, type CallSignal, type CallSnapshot, type CallTransport, type CallView } from '../../types';
import { readAvailability, availabilityMessage, safeCallError } from '../callAvailability';
import { CallSession } from './callSession';
import { DirectCallConnection } from './DirectCallConnection';
import { DirectSignalChannel } from './directCallContext';
import { DirectCallMedia } from './DirectCallMedia';
import { createOwnerToken, MIN_OWNER_TOKEN_LENGTH } from './ownerToken';
import { HEARTBEAT_MS } from './peerConnection';

const initialSnapshot = (): CallSnapshot => ({
  enabled: false,
  online: false,
  busy: false,
  call: null,
  availability: null,
  muted: false,
  remoteMuted: null,
  sharing: false,
  remoteSharing: false,
  screenStopped: false,
  connection: 'idle',
  remoteAudio: null,
  remoteVideo: null,
  localScreen: null,
  error: null,
  cameraEnabled: false,
  cameraSupported: false,
  remoteCameraEnabled: false,
  cameraBusy: false,
  microphoneBusy: false,
  localCamera: null,
  remoteCamera: null,
  devices: [],
  cameraDeviceId: '',
  microphoneDeviceId: '',
  videoQuality: 'auto',
  roundTripMs: null,
});

interface CallStartOptions {
  video?: boolean;
  microphoneDeviceId?: string;
  cameraDeviceId?: string;
  muted?: boolean;
}

/**
 * Direct call client of one signed-in member: availability, starting, answering and ending.
 * It is owned by the application shell, never by a route component. Local tracks belong to DirectCallMedia and the
 * peer connection to DirectCallConnection.
 */
export class VoiceCallManager {
  private session = new CallSession(initialSnapshot());
  private signals: DirectSignalChannel;
  private media: DirectCallMedia;
  private connection: DirectCallConnection;
  private ownerToken = createOwnerToken();
  private registration = 0;
  private heartbeatTimer: ReturnType<typeof setInterval>;

  constructor(
    private hub: CallTransport,
    readonly userId: number,
    readonly accountId: number,
    readonly productId: number,
    private otherCallActive: () => boolean = () => false,
  ) {
    this.signals = new DirectSignalChannel(hub, this.session);
    const context = {
      hub,
      session: this.session,
      signals: this.signals,
      isCaller: () => this.state.call?.callerId === this.userId,
      receiveState: (view: CallView) => this.receiveState(view),
      fail: (message: string) => this.fail(message),
      signalFailed: () => {
        if (this.state.online) this.fail('Arama sinyali doğrulanamadı.');
      },
    };
    this.media = new DirectCallMedia(context);
    this.connection = new DirectCallConnection(context, this.media);
    hub.on('CallState', this.receiveState);
    hub.on('CallSignal', this.receiveSignal);
    hub.on('CallAvailability', this.receiveAvailability);
    this.heartbeatTimer = setInterval(this.sendHeartbeat, HEARTBEAT_MS);
  }

  subscribe = this.session.subscribe;
  getSnapshot = this.session.getSnapshot;
  private get state() {
    return this.session.state;
  }
  private update(patch: Partial<CallSnapshot>) {
    this.session.update(patch);
  }

  private sendHeartbeat = () => {
    const { call, online } = this.state;
    if (!call?.owned || !activeCall(call) || !online) return;
    const isCurrent = this.session.guard();
    void this.hub.invoke('CallHeartbeat', call.id).catch(() => {
      if (isCurrent() && this.state.call?.id === call.id) this.fail('Arama oturumu doğrulanamadı.');
    });
  };

  async setOnline(online: boolean) {
    const registration = ++this.registration;
    this.update({ online, enabled: false, availability: null });
    if (!online) {
      if (this.state.call && !this.state.call.owned) this.clear();
      if (this.state.call?.owned && activeCall(this.state.call)) this.connection.waitForRecovery();
      return;
    }
    try {
      const availability = await this.hub.invoke<unknown>('CallRegister', this.accountId, this.productId);
      if (registration !== this.registration || this.session.disposed) return;
      this.receiveAvailability(availability);
      const { call } = this.state;
      if (call?.owned && activeCall(call)) {
        this.receiveState(await this.hub.invoke<CallView>('CallResume', call.id, this.ownerToken));
        this.connection.resume();
      }
    } catch {
      if (registration !== this.registration || this.session.disposed) return;
      this.update({ enabled: false });
      if (activeCall(this.state.call)) this.fail('Arama servisine erişilemiyor.');
    }
  }

  private receiveAvailability = (value: unknown) => {
    if (this.session.disposed) return;
    const previous = this.state.availability;
    const availability = readAvailability(value) ?? {
      enabled: false,
      status: 'TelemetryUnavailable' as const,
      reason: 'telemetry_unavailable',
      version: previous?.version ?? 1,
    };
    if (previous && availability.version < previous.version) return;
    const { enabled } = availability;
    const wasDisabled = previous?.enabled === false;
    const interrupted = !enabled && (activeCall(this.state.call) || this.state.busy || this.media.hasMicrophone);
    if (interrupted) this.clear(); // Stops every track before rendering the disabled state.
    if (enabled && wasDisabled && this.state.call?.endReason && !activeCall(this.state.call)) this.clear();
    let { error } = this.state;
    if (!enabled && (interrupted || error)) error = availabilityMessage(availability.reason);
    else if (enabled && wasDisabled) error = null;
    this.update({
      availability,
      enabled: enabled && this.state.online && this.ownerToken.length >= MIN_OWNER_TOKEN_LENGTH,
      error,
    });
  };

  /** Starts a direct call. Lobby choices (devices, start muted, camera) are optional. */
  async start(groupId: number, options: CallStartOptions = {}) {
    const { enabled, online, busy, call } = this.state;
    if (!enabled || !online || busy || activeCall(call) || this.otherCallActive()) return;
    if (options.cameraDeviceId !== undefined) this.update({ cameraDeviceId: options.cameraDeviceId });
    if (!(await this.media.acquireMicrophone(options.microphoneDeviceId, options.muted))) return;
    this.media.setCameraWanted(Boolean(options.video));
    if (activeCall(this.state.call) || this.otherCallActive()) {
      this.media.releaseMicrophone();
      return;
    }
    await this.openCall(
      () => this.hub.invoke<CallView>('CallStart', groupId, this.productId, this.accountId, this.ownerToken),
      error => {
        this.clear();
        this.update({
          error: safeCallError(
            error,
            'Arama başlatılamadı. Katılımcı meşgul olabilir veya arama sınırına ulaşılmış olabilir.',
          ),
        });
      },
    );
  }

  async accept(options: { video?: boolean } = {}) {
    const { enabled, online, busy, call } = this.state;
    if (!call || call.owned || call.state !== 'Ringing' || busy || !enabled || !online || this.otherCallActive())
      return;
    if (!(await this.media.acquireMicrophone())) return;
    this.media.setCameraWanted(Boolean(options.video));
    if (this.state.call?.id !== call.id || this.state.call.state !== 'Ringing' || this.otherCallActive()) {
      this.media.releaseMicrophone();
      return;
    }
    await this.openCall(
      () => this.hub.invoke<CallView>('CallAction', call.id, 'accept', this.ownerToken),
      () => {
        this.media.releaseMicrophone();
        this.update({ error: 'Arama başka bir sekmede yanıtlanmış veya sona ermiş olabilir.' });
      },
    );
  }

  /** Takes over the call the server opens. One that opens after this side already moved on is ended right away. */
  private async openCall(request: () => Promise<CallView>, onRefused: (error: unknown) => void) {
    const isCurrent = this.session.guard();
    this.update({ busy: true });
    try {
      const view = await request();
      if (!isCurrent()) {
        await this.hub.invoke('CallAction', view.id, 'end', null).catch(() => {});
        return;
      }
      this.receiveState(view);
    } catch (error) {
      if (isCurrent()) onRefused(error);
    } finally {
      if (isCurrent()) this.update({ busy: false });
    }
  }

  async end() {
    const { call } = this.state;
    const isCurrent = this.session.startGeneration();
    this.teardown();
    if (!call || !activeCall(call)) {
      this.clear();
      return;
    }
    try {
      this.receiveState(await this.hub.invoke<CallView>('CallAction', call.id, call.owned ? 'end' : 'reject', null));
    } catch {
      if (isCurrent()) this.clear();
    }
  }
  dismissError = () => this.update({ error: null });
  dismiss = () => {
    if (!activeCall(this.state.call)) this.clear();
  };

  toggleMute = () => {
    if (!this.media.hasMicrophone) return;
    const muted = !this.state.muted;
    this.media.setMuted(muted);
    if (this.connection.isOpen && this.state.online)
      void this.signals.send({ kind: 'microphone', muted }).catch(() => {});
  };
  refreshDevices() {
    return this.media.refreshDevices();
  }
  selectMicrophone(deviceId: string) {
    return this.media.selectMicrophone(deviceId);
  }
  selectCamera(deviceId: string) {
    return this.media.selectCamera(deviceId);
  }
  toggleCamera() {
    return this.media.toggleCamera();
  }
  setVideoQuality(videoQuality: CallSnapshot['videoQuality']) {
    return this.media.setVideoQuality(videoQuality);
  }
  toggleScreen() {
    return this.media.toggleScreen();
  }

  private receiveState = (view: CallView) => {
    if (view.isGroup || this.session.disposed) return;
    if (
      view.accountId !== this.accountId ||
      view.productId !== this.productId ||
      !view.members.some(m => m.userId === this.userId)
    )
      return;
    if (!view.owned && view.state === 'Ringing' && view.callerId === this.userId) return;
    const previous = this.state.call;
    const sameCall = previous?.id === view.id;
    if (sameCall && previous.version >= view.version) return;
    if (previous && activeCall(previous) && !sameCall) return;
    if (!view.owned && view.state !== 'Ringing') {
      if (sameCall && !previous.owned) this.clear();
      return;
    }
    if (!sameCall) {
      this.signals.startCall();
      this.connection.startCall();
    }
    this.update({ call: view, error: null });
    if (!activeCall(view)) {
      this.session.startGeneration();
      this.teardown();
      if (view.endReason) this.update({ error: availabilityMessage(view.endReason) });
      return;
    }
    if (view.owned && view.state !== 'Ringing') this.connection.open();
  };
  private receiveSignal = (signal: CallSignal) => {
    const { call } = this.state;
    if (signal.callId === call?.id && call.owned && activeCall(call)) this.connection.receive(signal);
  };

  private teardown() {
    this.media.release();
    this.connection.close();
    this.update({
      connection: 'idle',
      sharing: false,
      muted: false,
      remoteMuted: null,
      remoteSharing: false,
      screenStopped: false,
      remoteAudio: null,
      remoteVideo: null,
      localScreen: null,
      busy: false,
      localCamera: null,
      remoteCamera: null,
      cameraEnabled: false,
      remoteCameraEnabled: false,
      cameraSupported: false,
      cameraBusy: false,
      microphoneBusy: false,
      devices: [],
      roundTripMs: null,
    });
  }
  private clear() {
    this.session.startGeneration();
    this.teardown();
    this.update({ call: null });
  }
  private fail(message: string) {
    const { call } = this.state;
    this.clear();
    this.update({ error: message, connection: 'failed' });
    if (call?.owned && this.state.online && activeCall(call))
      void this.hub.invoke('CallAction', call.id, 'fail', null).catch(() => {});
  }
  dispose() {
    if (this.session.disposed) return;
    const { call } = this.state;
    this.clear();
    this.update({ enabled: false, online: false });
    this.session.dispose();
    this.registration++;
    this.hub.off('CallState', this.receiveState);
    this.hub.off('CallSignal', this.receiveSignal);
    this.hub.off('CallAvailability', this.receiveAvailability);
    clearInterval(this.heartbeatTimer);
    if (call?.owned && activeCall(call)) void this.hub.invoke('CallAction', call.id, 'end', null).catch(() => {});
  }
}
