import { activeCall, type CallSignal, type CallView } from '../../types';
import type { DirectCallContext } from './directCallContext';
import type { DirectCallMedia } from './DirectCallMedia';
import {
  closePeerConnection,
  localCandidateSignal,
  MAX_PENDING_SIGNALS,
  OFFLINE_GRACE_MS,
  readRelayCandidate,
  readRoundTrip,
  ROUND_TRIP_POLL_MS,
} from './peerConnection';
import { fetchRelayCredentials, relayOnlyConfiguration, renewalDelay } from './relayCredentials';
import { readOfferedVideo, type OfferedVideo } from './sessionDescription';

const FIRST_CONNECTION_TIMEOUT_MS = 50_000;
const DISCONNECT_GRACE_MS = 3_000;
const RESTART_RETRY_DELAY_MS = 7_000;
const MAX_RESTARTS = 3;
const NO_OFFERED_VIDEO: OfferedVideo = { mids: [], directions: [] };

/** The relay-only peer connection of a direct call: setup, offer/answer, ICE restarts and credential renewal. */
export class DirectCallConnection {
  private peer: RTCPeerConnection | null = null;
  private offeredVideo = NO_OFFERED_VIDEO;
  private negotiationPending = false;
  private offerInFlight = false;
  private ignoreOffer = false;
  /** Highest signal sequence taken from the other side; older ones are replays. */
  private remoteSequence = 0;
  private restartAttempts = 0;
  /** Remote candidates that arrived before the remote description. */
  private candidates: RTCIceCandidateInit[] = [];
  /** Signals that arrived before the peer connection existed. */
  private pendingSignals: CallSignal[] = [];
  private operations: Promise<void> = Promise.resolve();
  private renewTimer?: ReturnType<typeof setTimeout>;
  private recoveryTimer?: ReturnType<typeof setTimeout>;
  private connectionTimer?: ReturnType<typeof setTimeout>;
  private statsTimer?: ReturnType<typeof setInterval>;

  constructor(
    private context: DirectCallContext,
    private media: DirectCallMedia,
  ) {}

  private get session() {
    return this.context.session;
  }

  get isOpen() {
    return Boolean(this.peer);
  }

  startCall() {
    this.remoteSequence = 0;
    this.restartAttempts = 0;
    this.ignoreOffer = false;
  }
  open() {
    this.enqueue(() => this.ensurePeer());
  }
  /** The hub connection dropped: give it some time to come back before the call is given up. */
  waitForRecovery() {
    this.session.update({ connection: 'recovering' });
    clearTimeout(this.recoveryTimer);
    this.recoveryTimer = setTimeout(() => this.context.fail('Bağlantı yeniden kurulamadı.'), OFFLINE_GRACE_MS);
  }
  resume() {
    clearTimeout(this.recoveryTimer);
    if (!this.peer) return;
    this.enqueue(() => this.restart());
    void this.media.announce();
  }
  receive(signal: CallSignal) {
    if (signal.sequence <= this.remoteSequence) return;
    this.remoteSequence = signal.sequence;
    this.enqueue(async () => {
      if (this.peer) await this.handleSignal(signal);
      else if (this.pendingSignals.length < MAX_PENDING_SIGNALS) this.pendingSignals.push(signal);
    });
  }
  close() {
    this.negotiationPending = false;
    this.offeredVideo = NO_OFFERED_VIDEO;
    clearTimeout(this.renewTimer);
    clearTimeout(this.recoveryTimer);
    clearTimeout(this.connectionTimer);
    clearInterval(this.statsTimer);
    const { peer } = this;
    this.peer = null;
    if (peer) closePeerConnection(peer);
    this.candidates = [];
    this.pendingSignals = [];
  }

  /** Negotiation steps never overlap; one that fails ends the call. */
  private enqueue(operation: () => Promise<void>) {
    const isCurrent = this.session.guard();
    this.operations = this.operations
      .then(async () => {
        if (isCurrent()) await operation();
      })
      .catch(() => {
        if (isCurrent()) this.context.fail('Güvenli arama bağlantısı kurulamadı.');
      });
  }

  /** Fetches TURN credentials, applies them to the open connection and schedules the next renewal. */
  private async refreshCredentials(peer?: RTCPeerConnection) {
    const { id } = this.session.state.call!;
    const { iceServers, expiresAt } = await fetchRelayCredentials(this.context.hub, id);
    const { call } = this.session.state;
    if (this.session.disposed || call?.id !== id || !activeCall(call)) throw new Error('Call ended');
    peer?.setConfiguration(relayOnlyConfiguration(iceServers));
    clearTimeout(this.renewTimer);
    this.renewTimer = setTimeout(
      () =>
        this.enqueue(async () => {
          if (!this.peer) return;
          await this.refreshCredentials(this.peer);
          // Both peers renew; only caller initiates ICE to avoid restart glare.
          if (this.context.isCaller()) await this.negotiate(true);
        }),
      renewalDelay(expiresAt),
    );
    return iceServers;
  }

  private async ensurePeer() {
    if (this.peer || !this.media.hasMicrophone || !activeCall(this.session.state.call)) return;
    const isCurrent = this.session.guard();
    const iceServers = await this.refreshCredentials();
    if (!isCurrent() || !this.media.hasMicrophone) return;
    const peer = new RTCPeerConnection(relayOnlyConfiguration(iceServers));
    this.peer = peer;
    this.session.update({ connection: 'connecting' });
    this.media.attachMicrophone(peer);
    if (this.context.isCaller()) this.media.reserveVideoSlots(peer);
    peer.onicecandidate = ({ candidate }) => {
      if (candidate?.type !== 'relay') return;
      void this.context.signals.send(localCandidateSignal(candidate)).catch(() => {
        if (this.peer === peer) this.context.signalFailed();
      });
    };
    peer.ontrack = event => this.receiveTrack(peer, event);
    peer.onconnectionstatechange = () => this.connectionStateChanged(peer);
    peer.onnegotiationneeded = () => {
      if (!this.context.isCaller()) return;
      this.negotiationPending = true;
      this.enqueue(() => this.negotiate());
    };
    this.connectionTimer = setTimeout(
      () => this.context.fail('Güvenli bağlantı zaman aşımına uğradı.'),
      FIRST_CONNECTION_TIMEOUT_MS,
    );
    for (const signal of this.pendingSignals.splice(0)) await this.handleSignal(signal);
  }

  private receiveTrack(peer: RTCPeerConnection, { track, transceiver }: RTCTrackEvent) {
    const stream = new MediaStream([track]);
    if (track.kind === 'audio') {
      this.session.update({ remoteAudio: stream });
      return;
    }
    this.bindOfferedSlots(peer); // track can fire while setRemoteDescription is completing.
    const isCamera = this.media.isCameraSlot(transceiver);
    this.session.update(isCamera ? { remoteCamera: stream } : { remoteVideo: stream });
    track.onended = () => {
      if (this.peer !== peer) return;
      this.session.update(
        isCamera
          ? { remoteCamera: null, remoteCameraEnabled: false }
          : { remoteVideo: null, remoteSharing: false, screenStopped: true },
      );
    };
  }

  private connectionStateChanged(peer: RTCPeerConnection) {
    if (this.peer !== peer) return;
    if (peer.connectionState === 'connected') this.connected(peer);
    else if (peer.connectionState === 'disconnected' || peer.connectionState === 'failed') {
      this.session.update({ connection: 'recovering' });
      clearTimeout(this.recoveryTimer);
      this.recoveryTimer = setTimeout(
        () => this.enqueue(() => this.restart()),
        peer.connectionState === 'failed' ? 0 : DISCONNECT_GRACE_MS,
      );
    }
  }
  private connected(peer: RTCPeerConnection) {
    clearTimeout(this.connectionTimer);
    clearTimeout(this.recoveryTimer);
    this.restartAttempts = 0;
    this.session.update({ connection: 'connected' });
    void this.media.announce();
    void this.media.tuneCamera();
    this.media.startWantedCamera();
    this.watchRoundTrip(peer);
    void this.context.hub
      .invoke<CallView>('CallAction', this.session.state.call!.id, 'connected', null)
      .then(view => this.context.receiveState(view))
      .catch(() => {
        if (this.peer === peer) this.context.signalFailed();
      });
  }
  private watchRoundTrip(peer: RTCPeerConnection) {
    clearInterval(this.statsTimer);
    const read = async () => {
      if (this.peer !== peer) return;
      const roundTripMs = await readRoundTrip(peer);
      if (this.peer === peer && roundTripMs !== this.session.state.roundTripMs) this.session.update({ roundTripMs });
    };
    void read();
    this.statsTimer = setInterval(() => void read(), ROUND_TRIP_POLL_MS);
  }

  private bindOfferedSlots(peer: RTCPeerConnection) {
    if (this.peer === peer && !this.context.isCaller()) this.media.bindOfferedSlots(peer, this.offeredVideo);
  }

  private async negotiate(iceRestart = false) {
    const { peer } = this;
    if (!peer || !this.session.state.online || !this.context.isCaller()) return;
    if (iceRestart && peer.signalingState === 'have-local-offer') await peer.setLocalDescription({ type: 'rollback' });
    if (peer.signalingState !== 'stable') return;
    this.negotiationPending = false;
    try {
      this.offerInFlight = true;
      const inSameCall = this.session.guard();
      const isCurrent = () => this.peer === peer && inSameCall();
      const offer = await peer.createOffer({ iceRestart });
      if (!isCurrent()) return;
      await peer.setLocalDescription(offer);
      if (!isCurrent()) return;
      await this.context.signals.send({ kind: 'offer', sdp: peer.localDescription!.sdp });
    } finally {
      this.offerInFlight = false;
    }
  }

  private async handleSignal(signal: CallSignal) {
    const { peer } = this;
    if (!peer) return;
    switch (signal.kind) {
      case 'microphone':
        if (typeof signal.muted === 'boolean') this.session.update({ remoteMuted: signal.muted });
        return;
      case 'restart':
        await this.restart(false);
        return;
      case 'camera':
        this.media.receiveCameraSignal(signal);
        return;
      case 'screen':
        this.session.update({ remoteSharing: Boolean(signal.sharing), screenStopped: !signal.sharing });
        return;
      case 'ice':
        await this.receiveCandidate(peer, signal);
        return;
      case 'offer':
      case 'answer':
        if (signal.sdp) await this.receiveDescription(peer, signal.kind, signal.sdp);
    }
  }
  private async receiveCandidate(peer: RTCPeerConnection, signal: CallSignal) {
    const candidate = readRelayCandidate(signal);
    if (!candidate) return;
    if (!peer.remoteDescription) {
      if (this.candidates.length < MAX_PENDING_SIGNALS) this.candidates.push(candidate);
    } else if (!this.ignoreOffer) await peer.addIceCandidate(candidate);
  }
  private async receiveDescription(peer: RTCPeerConnection, type: 'offer' | 'answer', sdp: string) {
    const collision = type === 'offer' && (this.offerInFlight || peer.signalingState !== 'stable');
    this.ignoreOffer = this.context.isCaller() && collision;
    if (this.ignoreOffer) return;
    if (type === 'offer') this.offeredVideo = readOfferedVideo(sdp);
    await peer.setRemoteDescription({ type, sdp });
    if (this.peer !== peer) return;
    this.bindOfferedSlots(peer);
    for (const candidate of this.candidates.splice(0)) await peer.addIceCandidate(candidate);
    if (type === 'offer') {
      await peer.setLocalDescription(await peer.createAnswer());
      if (this.peer !== peer) return;
      await this.context.signals.send({ kind: 'answer', sdp: peer.localDescription!.sdp });
    }
    if (this.negotiationPending && peer.signalingState === 'stable') await this.negotiate();
    await this.media.tuneCamera();
  }

  /** `notify` asks the other side to restart too; it is false when the other side asked first. */
  private async restart(notify = true) {
    const { peer } = this;
    if (!peer || !this.session.state.online) return;
    const inSameCall = this.session.guard();
    const isCurrent = () => this.peer === peer && inSameCall();
    if (++this.restartAttempts > MAX_RESTARTS) {
      this.context.fail('TURN bağlantısı yeniden kurulamadı.');
      return;
    }
    await this.refreshCredentials(peer);
    if (!isCurrent()) return;
    if (notify) await this.context.signals.send({ kind: 'restart' });
    if (!isCurrent()) return;
    if (this.context.isCaller()) await this.negotiate(true);
    clearTimeout(this.recoveryTimer);
    this.recoveryTimer = setTimeout(() => {
      if (this.peer?.connectionState !== 'connected') this.enqueue(() => this.restart());
    }, RESTART_RETRY_DELAY_MS);
  }
}
