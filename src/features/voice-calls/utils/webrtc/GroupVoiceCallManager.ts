import { activeCall, type CallSignal, type CallTransport, type CallView, type GroupCallSnapshot } from '../../types';
import { safeCallError } from '../callAvailability';
import type { GroupCallLifecycle } from '../../api/groupCallLifecycle';
import { CallSession } from './callSession';
import { readDevicePreferences } from './devicePreferences';
import { GroupInvitations } from './groupInvitations';
import { GroupLocalMedia } from './GroupLocalMedia';
import { GroupPeerMesh } from './GroupPeerMesh';
import { callsSupported, microphoneErrorMessage, stopTracks } from './mediaDevices';
import { createOwnerToken, MIN_OWNER_TOKEN_LENGTH } from './ownerToken';
import { HEARTBEAT_MS, MAX_PENDING_SIGNALS, OFFLINE_GRACE_MS } from './peerConnection';
import { fetchRelayCredentials, renewalDelay } from './relayCredentials';
import { SerialQueue } from './serialQueue';

const initialSnapshot = (): GroupCallSnapshot => ({
  calls: {},
  call: null,
  incoming: null,
  busy: false,
  muted: false,
  online: false,
  cleanupPending: false,
  error: null,
  audio: [],
  connected: [],
  localCamera: null,
  localScreen: null,
  cameraBusy: false,
  screenBusy: false,
  video: [],
  localMicrophone: null,
  devices: [],
  ...readDevicePreferences(),
});

/**
 * Group call client of one signed-in member: which rooms are running, who invites, joining and leaving.
 * It lives in the application shell, so a call survives route changes. Local tracks belong to GroupLocalMedia and
 * the connections to the other participants to GroupPeerMesh.
 */
export class GroupVoiceCallManager {
  private session = new CallSession(initialSnapshot());
  private invitations: GroupInvitations;
  private mesh: GroupPeerMesh;
  private media: GroupLocalMedia;
  private ownerToken = createOwnerToken();
  private iceServers: RTCIceServer[] | null = null;
  private credentialsRequest: Promise<void> | null = null;
  private joining = false;
  /** Signals that arrived between joining the room and learning its state. */
  private pendingSignals: CallSignal[] = [];
  private watched = new Set<number>();
  private peerUpdates = new SerialQueue();
  private heartbeatTimer: ReturnType<typeof setInterval>;
  private renewTimer?: ReturnType<typeof setTimeout>;
  private offlineTimer?: ReturnType<typeof setTimeout>;
  private wantsOnline = false;
  private onlineOperation = 0;
  private acceptingInvitationId: string | null = null;

  constructor(
    private hub: CallTransport,
    readonly userId: number,
    readonly accountId: number,
    readonly productId: number,
    private otherCallActive: () => boolean,
    private lifecycle?: GroupCallLifecycle,
  ) {
    this.invitations = new GroupInvitations(userId);
    this.mesh = new GroupPeerMesh(hub, this.session, userId);
    this.media = new GroupLocalMedia(this.session, this.mesh, () =>
      this.fail('Mikrofon bağlantısı kesildi. Tekrar katılabilirsiniz.'),
    );
    hub.on('GroupCallState', this.receiveState);
    hub.on('GroupCallSignal', this.receiveSignal);
    this.heartbeatTimer = setInterval(this.sendHeartbeat, HEARTBEAT_MS);
  }

  subscribe = this.session.subscribe;
  getSnapshot = this.session.getSnapshot;
  private get state() {
    return this.session.state;
  }
  private update(patch: Partial<GroupCallSnapshot>) {
    this.session.update(patch);
  }
  dismissError = () => this.update({ error: null });

  private sendHeartbeat = () => {
    const { call, online } = this.state;
    if (!call?.owned || !online) return;
    const isCurrent = this.session.guard();
    void this.hub.invoke('CallHeartbeat', call.id).catch(() => {
      if (isCurrent()) this.fail('Grup görüşmesi doğrulanamadı. Tekrar katılabilirsiniz.');
    });
  };

  /** Rings a member who has not joined yet; the server restarts their invitation window. */
  async ring(userId: number) {
    const { call, online } = this.state;
    if (!call || !online) return;
    try {
      this.receiveState(await this.hub.invoke<CallView>('CallGroupRing', call.id, userId));
    } catch (error) {
      this.update({ error: safeCallError(error, 'Kişi tekrar çağrılamadı. Biraz sonra yeniden deneyin.') });
    }
  }
  private refreshInvitations() {
    this.invitations.cancelExpiry();
    const { call, calls, incoming: ringing } = this.state;
    const incoming = call ? null : this.invitations.pick(Object.values(calls), ringing);
    this.update({ incoming });
    if (incoming) this.invitations.dismissAtExpiry(incoming, () => this.refreshInvitations());
  }
  async acceptIncoming() {
    const { incoming, busy, call } = this.state;
    if (!incoming || busy || call || this.otherCallActive()) return;
    this.acceptingInvitationId = incoming.id;
    try {
      await this.join(incoming.groupId, incoming.id);
    } finally {
      if (this.acceptingInvitationId === incoming.id) this.acceptingInvitationId = null;
    }
  }
  async declineIncoming() {
    const { incoming } = this.state;
    if (!incoming) return;
    this.invitations.dismiss(incoming);
    if (this.acceptingInvitationId === incoming.id && !this.state.call) {
      this.session.startGeneration();
      this.cleanup();
      this.acceptingInvitationId = null;
    }
    this.refreshInvitations();
    // Reject dismisses this member's invitation on their other tabs too; it never leaves or ends the room.
    try {
      this.receiveState(await this.hub.invoke<CallView>('CallAction', incoming.id, 'reject', null));
    } catch {
      /* Locally dismissed even if the room ended or signaling was interrupted. */
    }
  }

  async watch(groupId: number) {
    this.watched.add(groupId);
    if (!this.state.online) return;
    try {
      const view = await this.hub.invoke<CallView | null>('CallGroupState', groupId, this.productId, this.accountId);
      if (this.session.disposed || !this.watched.has(groupId)) return;
      if (view) this.receiveState(view);
      else {
        const calls = { ...this.state.calls };
        delete calls[groupId];
        this.update({ calls });
        this.refreshInvitations();
      }
    } catch {
      /* Joining always revalidates access on the server. */
    }
  }
  unwatch(groupId: number) {
    this.watched.delete(groupId);
  }

  async setOnline(online: boolean) {
    if (this.session.disposed || online === this.wantsOnline) return;
    this.wantsOnline = online;
    const operation = ++this.onlineOperation;
    if (online && !this.state.call) {
      await this.recoverPreviousRoom();
      if (this.session.disposed || operation !== this.onlineOperation) return;
    }
    this.update({ online });
    clearTimeout(this.offlineTimer);
    if (!online) {
      if (this.state.call)
        this.offlineTimer = setTimeout(
          () => this.fail('Bağlantı kesildi. Görüşmeye tekrar katılabilirsiniz.'),
          OFFLINE_GRACE_MS,
        );
      return;
    }
    if (this.state.call && !(await this.resume(this.state.call.id))) return;
    await Promise.all([...this.watched].map(id => this.watch(id)));
  }
  private async recoverPreviousRoom() {
    if (this.lifecycle) this.update({ cleanupPending: true });
    try {
      await this.lifecycle?.recover();
      this.update({ cleanupPending: false });
    } catch {
      this.update({
        cleanupPending: true,
        error: 'Önceki görüşme temizlenemedi. Katılmayı tekrar deneyebilirsiniz.',
      });
    }
  }
  /** False when the call was left or replaced while the server answered. */
  private async resume(callId: string): Promise<boolean> {
    const isCurrent = this.session.guard();
    try {
      const resumed = await this.hub.invoke<CallView>('CallResume', callId, this.ownerToken);
      if (!isCurrent()) return false;
      this.receiveState(resumed);
      this.mesh.resumeAll();
    } catch {
      if (isCurrent()) this.fail('Görüşmeye yeniden katılın.');
    }
    return true;
  }
  disable() {
    this.session.startGeneration();
    this.cleanup();
    this.invitations.cancelExpiry();
    this.update({ call: null, incoming: null, calls: {}, busy: false });
  }

  async join(groupId: number, expectedCallId?: string) {
    if (this.session.disposed || this.ownerToken.length < MIN_OWNER_TOKEN_LENGTH) return;
    if (!this.state.online || this.state.busy || this.state.call || this.otherCallActive()) return;
    if (!callsSupported()) {
      this.update({ error: 'Sesli görüşme için HTTPS ve WebRTC destekleyen bir tarayıcı gerekir.' });
      return;
    }
    const isCurrent = this.session.startGeneration();
    const canContinue = () => isCurrent() && this.state.online && !this.otherCallActive();
    this.joining = true;
    this.update({ busy: true, error: null });
    let joined: CallView | null = null;
    try {
      if (this.lifecycle) await this.closePreviousRoom(this.lifecycle);
      this.update({ cleanupPending: false });
      if (!canContinue()) return;
      const stream = await this.media.openMicrophone();
      const invitationReplaced = expectedCallId && this.state.calls[groupId]?.id !== expectedCallId;
      if (!canContinue() || invitationReplaced) {
        stopTracks(stream);
        return;
      }
      this.media.adoptMicrophone(stream);
      joined = expectedCallId
        ? await this.hub.invoke<CallView>('CallGroupAccept', expectedCallId, this.ownerToken)
        : await this.hub.invoke<CallView>('CallGroupJoin', groupId, this.productId, this.accountId, this.ownerToken);
      if (!isCurrent()) {
        await this.endOnServer(joined.id);
        return;
      }
      this.receiveState(joined);
      await this.refreshCredentials();
      if (isCurrent()) this.syncPeers();
    } catch (error) {
      if (!isCurrent()) return;
      this.session.startGeneration();
      this.cleanup();
      this.update({
        call: null,
        error: microphoneErrorMessage(error) ?? safeCallError(error, 'Grup görüşmesine katılınamadı. Tekrar deneyin.'),
      });
      if (joined) void this.endOnServer(joined.id);
    } finally {
      if (isCurrent()) {
        this.joining = false;
        this.update({ busy: false });
      }
    }
  }
  private async closePreviousRoom(lifecycle: GroupCallLifecycle) {
    try {
      await lifecycle.recover();
    } catch (error) {
      this.update({ cleanupPending: true });
      throw error;
    }
  }
  private async endOnServer(callId: string) {
    await this.hub.invoke('CallAction', callId, 'end', null).catch(() => {});
  }

  async leave() {
    const { call } = this.state;
    const isCurrent = this.session.startGeneration();
    this.cleanup();
    this.update({ call: null, busy: Boolean(call) });
    if (!call) return;
    try {
      this.receiveState(await this.hub.invoke<CallView>('CallAction', call.id, 'end', null));
    } catch {
      this.update({ error: 'Ayrılma isteği iletilemedi. Oturum bağlantı süresi sonunda kapanacak.' });
    } finally {
      if (isCurrent()) this.update({ busy: false });
    }
  }
  leaveForPageHide() {
    if (this.state.call?.owned) this.lifecycle?.release();
    void this.leave();
  }

  toggleMute = () => this.media.toggleMute();
  toggleHand = () => {
    if (!this.state.call) return;
    const handRaised = !this.state.handRaised;
    this.update({ handRaised });
    this.mesh.broadcast({ kind: 'hand', sharing: handRaised });
  };
  setPreferredDevices(choice: { camera?: string; microphone?: string }) {
    this.media.setPreferredDevices(choice);
  }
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
    return this.media.toggleVideo('camera');
  }
  toggleScreen() {
    return this.media.toggleVideo('screen');
  }

  private receiveState = (view: CallView) => {
    if (
      this.session.disposed ||
      !view.isGroup ||
      view.accountId !== this.accountId ||
      view.productId !== this.productId ||
      !view.members.some(m => m.userId === this.userId)
    )
      return;
    const previous = this.state.calls[view.groupId];
    if (previous?.id === view.id && previous.version > view.version) return;
    const calls = { ...this.state.calls };
    if (activeCall(view)) calls[view.groupId] = view;
    else delete calls[view.groupId];
    if (view.owned || view.participants?.some(p => p.userId === this.userId)) this.invitations.dismiss(view);
    this.update({ calls });

    const { call } = this.state;
    if (call?.id === view.id && (!activeCall(view) || !view.owned)) {
      this.session.startGeneration();
      this.cleanup();
      this.update({ call: null, busy: false });
      this.refreshInvitations();
      return;
    }
    const ownRoom = call?.id === view.id || (view.owned && this.joining && this.media.microphone && !call);
    if (ownRoom) this.update({ call: view });
    this.refreshInvitations();
    if (ownRoom) this.enterRoom(view);
  };
  private enterRoom(view: CallView) {
    const self = view.participants?.find(p => p.userId === this.userId);
    if (self) this.lifecycle?.remember(view.id, self.joinId);
    for (const signal of this.pendingSignals.splice(0)) this.receiveSignal(signal);
    this.updatePeers(() => {
      if (this.iceServers) this.syncPeers();
    });
  }

  private receiveSignal = (signal: CallSignal) => {
    const { call } = this.state;
    if (!call && this.joining && this.media.microphone) {
      if (this.pendingSignals.length < MAX_PENDING_SIGNALS) this.pendingSignals.push(signal);
      return;
    }
    if (
      signal.callId !== call?.id ||
      signal.targetUserId !== this.userId ||
      signal.targetJoinId !== call.participants?.find(p => p.userId === this.userId)?.joinId
    )
      return;
    // State notification can race media setup; preserve signaling until credentials/peers exist.
    this.updatePeers(async isCurrent => {
      if (!this.iceServers) await this.refreshCredentials();
      if (!isCurrent()) return;
      this.syncPeers();
      this.mesh.receive(signal);
    });
  };

  /** Room states and signals reach the peers strictly in arrival order. */
  private updatePeers(operation: (isCurrent: () => boolean) => void | Promise<void>) {
    const isCurrent = this.session.guard();
    void this.peerUpdates
      .run(async () => {
        if (isCurrent()) await operation(isCurrent);
      })
      .catch(() => {
        if (isCurrent()) this.fail('Ses bağlantısı kurulamadı. Tekrar katılabilirsiniz.');
      });
  }
  private syncPeers() {
    const { call } = this.state;
    const { microphone } = this.media;
    if (call && microphone && this.iceServers) this.mesh.sync(call.participants ?? [], this.iceServers, microphone);
  }

  private async refreshCredentials() {
    if (this.credentialsRequest) return this.credentialsRequest;
    const request = this.fetchCredentials();
    this.credentialsRequest = request;
    try {
      await request;
    } finally {
      if (this.credentialsRequest === request) this.credentialsRequest = null;
    }
  }
  private async fetchCredentials() {
    const { call } = this.state;
    if (!call) return;
    const isCurrent = this.session.guard();
    const { iceServers, expiresAt } = await fetchRelayCredentials(this.hub, call.id);
    if (!isCurrent()) return;
    this.iceServers = iceServers;
    this.mesh.setIceServers(iceServers);
    clearTimeout(this.renewTimer);
    this.renewTimer = setTimeout(() => {
      void this.refreshCredentials()
        .then(() => {
          if (isCurrent()) this.mesh.restartAll();
        })
        .catch(() => {
          if (isCurrent()) this.fail('Güvenli ses bağlantısı yenilenemedi.');
        });
    }, renewalDelay(expiresAt));
  }

  private cleanup() {
    clearTimeout(this.renewTimer);
    clearTimeout(this.offlineTimer);
    this.media.releaseVideo();
    this.mesh.closeAll();
    this.media.releaseMicrophone();
    this.iceServers = null;
    this.credentialsRequest = null;
    this.joining = false;
    this.pendingSignals = [];
    this.update({
      audio: [],
      video: [],
      connected: [],
      muted: false,
      busy: false,
      localCamera: null,
      localScreen: null,
      cameraBusy: false,
      screenBusy: false,
      localMicrophone: null,
      roundTrip: {},
      handRaised: false,
    });
  }
  private fail(error: string) {
    void this.leave();
    this.update({ error });
  }
  dispose() {
    if (this.session.disposed) return;
    void this.leave();
    this.session.dispose();
    clearInterval(this.heartbeatTimer);
    this.invitations.cancelExpiry();
    this.hub.off('GroupCallState', this.receiveState);
    this.hub.off('GroupCallSignal', this.receiveSignal);
  }
}
