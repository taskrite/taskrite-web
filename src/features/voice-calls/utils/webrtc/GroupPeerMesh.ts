import type {
  CallSignal,
  CallTransport,
  CallView,
  GroupCallSnapshot,
  GroupParticipantVideo,
  VideoKind,
} from '../../types';
import type { CallSession } from './callSession';
import {
  closePeerConnection,
  limitVideoSender,
  localCandidateSignal,
  MAX_PENDING_SIGNALS,
  readRelayCandidate,
  readRoundTrip,
  ROUND_TRIP_POLL_MS,
} from './peerConnection';
import { relayOnlyConfiguration } from './relayCredentials';
import { SerialQueue } from './serialQueue';
import { findTransceiver, readOfferedVideo } from './sessionDescription';

type Participant = NonNullable<CallView['participants']>[number];
type SignalPayload = Pick<CallSignal, 'kind' | 'sdp' | 'candidate' | 'sdpMid' | 'sdpMLineIndex' | 'sharing' | 'muted'>;

interface Peer {
  userId: number;
  joinId: string;
  pc: RTCPeerConnection;
  /** Remote candidates that arrived before the remote description. */
  candidates: RTCIceCandidateInit[];
  /** Highest signal sequence taken from this participant; older ones are replays. */
  sequence: number;
  operations: Promise<void>;
  restartTimer?: ReturnType<typeof setTimeout>;
  retries: number;
  screen?: RTCRtpTransceiver;
  camera?: RTCRtpTransceiver;
  offeredVideoMids: string[];
}

const FIRST_CONNECTION_TIMEOUT_MS = 15_000;
const RESTART_DELAY_MS = 3_000;
const RESTART_RETRY_DELAY_MS = 7_000;
const MAX_RESTARTS = 5;
/** Slot order in every offer: screen first, then camera. */
const VIDEO_KINDS = ['screen', 'camera'] as const satisfies readonly VideoKind[];
const VIDEO_LIMITS: Record<VideoKind, Partial<RTCRtpEncodingParameters>> = {
  camera: { maxBitrate: 600_000, maxFramerate: 24 },
  screen: { maxBitrate: 1_500_000, maxFramerate: 15 },
};

/**
 * One relay-only connection per remote participant. Of each pair, the member with the lower user id makes the
 * offers. Both video sections are reserved up front, so switching media only replaces tracks and never renegotiates.
 */
export class GroupPeerMesh {
  private peers = new Map<number, Peer>();
  private sequence = 0;
  private outgoing = new SerialQueue();
  private statsTimer?: ReturnType<typeof setInterval>;

  constructor(
    private hub: CallTransport,
    private session: CallSession<GroupCallSnapshot>,
    private userId: number,
  ) {}

  /** Brings the connections in line with who is in the room now; a rejoined member gets a fresh one. */
  sync(participants: Participant[], iceServers: RTCIceServer[], microphone: MediaStream) {
    for (const peer of this.peers.values())
      if (!participants.some(p => p.userId === peer.userId && p.joinId === peer.joinId)) this.close(peer);
    for (const participant of participants)
      if (participant.userId !== this.userId && !this.peers.has(participant.userId))
        this.connect(participant, iceServers, microphone);
  }

  setIceServers(iceServers: RTCIceServer[]) {
    this.peers.forEach(peer => peer.pc.setConfiguration(relayOnlyConfiguration(iceServers)));
  }

  restartAll() {
    this.peers.forEach(peer => this.queue(peer, () => this.restart(peer)));
  }

  /** After a dropped hub connection: renegotiate, then repeat the media state others may have missed. */
  resumeAll() {
    this.peers.forEach(peer =>
      this.queue(peer, async () => {
        await this.restart(peer);
        await this.announceMedia(peer);
      }),
    );
  }

  closeAll() {
    clearInterval(this.statsTimer);
    this.statsTimer = undefined;
    for (const peer of this.peers.values()) this.close(peer);
    this.sequence = 0;
  }

  /** Best-effort state for everyone; it is repeated whenever a peer (re)connects. */
  broadcast(payload: SignalPayload) {
    for (const peer of this.peers.values()) void this.send(peer, payload).catch(() => {});
  }

  async broadcastMedia() {
    await Promise.all(
      [...this.peers.values()].map(peer =>
        this.announceMedia(peer).catch(() => {
          if (this.isOpen(peer)) this.scheduleRestart(peer);
        }),
      ),
    );
  }

  async replaceMicrophone(track: MediaStreamTrack) {
    await Promise.all(
      [...this.peers.values()].map(({ pc }) =>
        pc
          .getTransceivers()
          .find(t => t.sender?.track?.kind === 'audio' || t.receiver?.track?.kind === 'audio')
          ?.sender.replaceTrack(track),
      ),
    );
  }

  /** Points every peer's slot at the current local track, or at nothing when that source is off. */
  async replaceVideo(kind: VideoKind) {
    await Promise.all(
      [...this.peers.values()].map(async peer => {
        try {
          await this.bindLocalTrack(peer, kind);
        } catch {
          if (!this.isOpen(peer)) return;
          this.session.update({ error: 'Bir katılımcıya görüntü gönderilemedi. Sesli görüşme devam ediyor.' });
          this.scheduleRestart(peer);
        }
      }),
    );
  }

  receive(signal: CallSignal) {
    const peer = this.peers.get(signal.fromUserId!);
    if (!peer || peer.joinId !== signal.fromJoinId || signal.sequence <= peer.sequence) return;
    peer.sequence = signal.sequence;
    this.queue(peer, () => this.handleSignal(peer, signal));
  }

  private isOpen(peer: Peer) {
    return this.peers.get(peer.userId) === peer;
  }
  private makesOffers(peer: Peer) {
    return this.userId < peer.userId;
  }

  private connect({ userId, joinId }: Participant, iceServers: RTCIceServer[], microphone: MediaStream) {
    const pc = new RTCPeerConnection(relayOnlyConfiguration(iceServers));
    const peer: Peer = {
      userId,
      joinId,
      pc,
      candidates: [],
      sequence: 0,
      operations: Promise.resolve(),
      retries: 0,
      offeredVideoMids: [],
    };
    this.peers.set(userId, peer);
    microphone.getAudioTracks().forEach(track => pc.addTrack(track, microphone));
    if (this.makesOffers(peer)) {
      peer.screen = pc.addTransceiver('video', { direction: 'sendrecv' });
      peer.camera = pc.addTransceiver('video', { direction: 'sendrecv' });
    }
    pc.onicecandidate = ({ candidate }) => {
      if (candidate?.type === 'relay') this.queue(peer, () => this.send(peer, localCandidateSignal(candidate)));
    };
    pc.ontrack = event => this.receiveTrack(peer, event);
    pc.onconnectionstatechange = () => this.connectionStateChanged(peer);
    this.scheduleRestart(peer, FIRST_CONNECTION_TIMEOUT_MS);
    if (this.makesOffers(peer)) this.queue(peer, () => this.offer(peer));
  }

  private close(peer: Peer) {
    const { userId } = peer;
    clearTimeout(peer.restartTimer);
    closePeerConnection(peer.pc);
    this.peers.delete(userId);
    const { audio, connected, video } = this.session.state;
    this.session.update({
      audio: audio.filter(entry => entry.userId !== userId),
      connected: connected.filter(id => id !== userId),
      video: video.filter(entry => entry.userId !== userId),
    });
  }

  private receiveTrack(peer: Peer, { track, transceiver }: RTCTrackEvent) {
    if (!this.isOpen(peer)) return;
    const { userId } = peer;
    if (track.kind === 'audio') {
      const others = this.session.state.audio.filter(entry => entry.userId !== userId);
      this.session.update({ audio: [...others, { userId, stream: new MediaStream([track]) }] });
      return;
    }
    this.bindVideoSlots(peer);
    const kind = (['camera', 'screen'] as const).find(slot => transceiver === peer[slot]);
    if (!kind) return;
    this.updateVideo(userId, { [kind]: new MediaStream([track]) });
    track.onended = () => {
      if (!this.isOpen(peer)) return;
      this.updateVideo(
        userId,
        kind === 'camera' ? { camera: null, cameraEnabled: false } : { screen: null, sharing: false },
      );
    };
  }

  private connectionStateChanged(peer: Peer) {
    if (!this.isOpen(peer)) return;
    const connected = this.session.state.connected.filter(id => id !== peer.userId);
    const { connectionState } = peer.pc;
    if (connectionState === 'connected') {
      clearTimeout(peer.restartTimer);
      peer.retries = 0;
      connected.push(peer.userId);
      this.watchRoundTrips();
      this.queue(peer, () => this.announceMedia(peer));
    } else if (connectionState === 'disconnected' || connectionState === 'failed') this.scheduleRestart(peer);
    this.session.update({ connected });
  }

  /** Polls every connected peer for its relay round trip while the call lasts. */
  private watchRoundTrips() {
    if (this.statsTimer) return;
    this.statsTimer = setInterval(() => void this.readRoundTrips(), ROUND_TRIP_POLL_MS);
  }
  private async readRoundTrips() {
    const isCurrent = this.session.guard();
    const roundTrip: Record<number, number> = {};
    await Promise.all(
      [...this.peers.values()].map(async ({ pc, userId }) => {
        if (pc.connectionState !== 'connected') return;
        const rtt = await readRoundTrip(pc);
        if (rtt != null) roundTrip[userId] = rtt;
      }),
    );
    if (isCurrent() && this.session.state.call) this.session.update({ roundTrip });
  }

  /** Negotiation steps of one peer never overlap; a failed step leads to an ICE restart. */
  private queue(peer: Peer, operation: () => Promise<void>) {
    peer.operations = peer.operations
      .then(async () => {
        if (this.isOpen(peer)) await operation();
      })
      .catch(() => {
        if (this.isOpen(peer)) this.scheduleRestart(peer);
      });
  }
  private scheduleRestart(peer: Peer, delay = RESTART_DELAY_MS) {
    clearTimeout(peer.restartTimer);
    peer.restartTimer = setTimeout(() => this.queue(peer, () => this.restart(peer)), delay);
  }
  private async restart(peer: Peer) {
    if (!this.session.state.online || !this.isOpen(peer)) return;
    if (++peer.retries > MAX_RESTARTS) {
      this.session.update({
        error: 'Bir katılımcıyla ses bağlantısı kurulamadı. Ayrılıp tekrar katılabilirsiniz.',
      });
      return;
    }
    await this.send(peer, { kind: 'restart' });
    if (this.makesOffers(peer)) await this.offer(peer, true);
    this.scheduleRestart(peer, RESTART_RETRY_DELAY_MS);
  }
  private async offer(peer: Peer, iceRestart = false) {
    const { pc } = peer;
    if (iceRestart && pc.signalingState === 'have-local-offer') await pc.setLocalDescription({ type: 'rollback' });
    if (pc.signalingState !== 'stable') return;
    await this.bindLocalVideo(peer);
    await pc.setLocalDescription(await pc.createOffer({ iceRestart }));
    await this.send(peer, { kind: 'offer', sdp: pc.localDescription!.sdp });
  }

  private localTrack(kind: VideoKind) {
    const { localCamera, localScreen } = this.session.state;
    const stream = kind === 'camera' ? localCamera : localScreen;
    return stream?.getVideoTracks()[0] ?? null;
  }
  private async bindLocalTrack(peer: Peer, kind: VideoKind) {
    const sender = peer[kind]?.sender;
    if (!sender) return;
    await sender.replaceTrack(this.localTrack(kind));
    await limitVideoSender(sender, VIDEO_LIMITS[kind]);
  }
  private async bindLocalVideo(peer: Peer) {
    for (const kind of VIDEO_KINDS) await this.bindLocalTrack(peer, kind);
  }
  /** The answering side finds its slots by the section ids of the offer. */
  private bindVideoSlots(peer: Peer) {
    const [screenMid, cameraMid] = peer.offeredVideoMids;
    if (peer.offeredVideoMids.length < 2) return;
    const transceivers = peer.pc.getTransceivers();
    peer.screen = findTransceiver(transceivers, screenMid);
    peer.camera = findTransceiver(transceivers, cameraMid);
    if (peer.screen) peer.screen.direction = 'sendrecv';
    if (peer.camera) peer.camera.direction = 'sendrecv';
  }

  private updateVideo(userId: number, patch: Partial<Omit<GroupParticipantVideo, 'userId'>>) {
    const { video } = this.session.state;
    const previous = video.find(entry => entry.userId === userId) ?? {
      userId,
      camera: null,
      screen: null,
      cameraEnabled: false,
      sharing: false,
    };
    this.session.update({ video: [...video.filter(entry => entry.userId !== userId), { ...previous, ...patch }] });
  }

  private async announceMedia(peer: Peer) {
    await this.send(peer, { kind: 'microphone', muted: this.session.state.muted }).catch(() => {});
    if (this.session.state.handRaised) await this.send(peer, { kind: 'hand', sharing: true }).catch(() => {});
    for (const kind of VIDEO_KINDS) {
      const mid = peer[kind]?.mid;
      if (mid == null) continue;
      const { localCamera, localScreen } = this.session.state;
      const sharing = Boolean(kind === 'camera' ? localCamera : localScreen);
      await this.send(peer, { kind, sharing, sdpMid: mid });
    }
  }

  private send(peer: Peer, payload: SignalPayload): Promise<void> {
    const { call, online } = this.session.state;
    const self = call?.participants?.find(p => p.userId === this.userId);
    if (!call || !self || !this.isOpen(peer) || !online) return Promise.resolve();
    const signal: CallSignal = {
      ...payload,
      callId: call.id,
      sequence: ++this.sequence,
      targetUserId: peer.userId,
      targetJoinId: peer.joinId,
      fromJoinId: self.joinId,
    };
    return this.outgoing.run(async () => {
      if (this.session.state.call?.id === call.id && this.isOpen(peer)) await this.hub.invoke('CallSignal', signal);
    });
  }

  private async handleSignal(peer: Peer, signal: CallSignal) {
    switch (signal.kind) {
      case 'microphone':
        if (typeof signal.muted === 'boolean') this.updateVideo(peer.userId, { muted: signal.muted });
        return;
      case 'hand':
        if (typeof signal.sharing === 'boolean') this.updateVideo(peer.userId, { handRaised: signal.sharing });
        return;
      case 'camera':
      case 'screen': {
        const slot = peer[signal.kind];
        if (!slot || signal.sdpMid !== slot.mid || typeof signal.sharing !== 'boolean') return;
        this.updateVideo(
          peer.userId,
          signal.kind === 'camera' ? { cameraEnabled: signal.sharing } : { sharing: signal.sharing },
        );
        return;
      }
      case 'restart':
        if (this.makesOffers(peer)) await this.offer(peer, true);
        return;
      case 'ice':
        await this.receiveCandidate(peer, signal);
        return;
      case 'offer':
      case 'answer':
        if (signal.sdp) await this.receiveDescription(peer, signal.kind, signal.sdp);
    }
  }
  private async receiveCandidate(peer: Peer, signal: CallSignal) {
    const candidate = readRelayCandidate(signal);
    if (!candidate) return;
    if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(candidate);
    else if (peer.candidates.length < MAX_PENDING_SIGNALS) peer.candidates.push(candidate);
  }
  private async receiveDescription(peer: Peer, type: 'offer' | 'answer', sdp: string) {
    const { pc } = peer;
    if (type === 'offer') peer.offeredVideoMids = readOfferedVideo(sdp).mids;
    await pc.setRemoteDescription({ type, sdp });
    this.bindVideoSlots(peer);
    await this.bindLocalVideo(peer);
    for (const candidate of peer.candidates.splice(0)) await pc.addIceCandidate(candidate);
    if (type === 'offer') {
      await pc.setLocalDescription(await pc.createAnswer());
      await this.send(peer, { kind: 'answer', sdp: pc.localDescription!.sdp });
    }
    await this.announceMedia(peer);
  }
}
