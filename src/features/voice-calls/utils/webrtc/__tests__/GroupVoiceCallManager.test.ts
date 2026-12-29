import { GroupVoiceCallManager } from '../GroupVoiceCallManager';
import { cameraErrorMessage, microphoneErrorMessage } from '../mediaDevices';
import type { CallView } from '@/features/voice-calls/types';

const view = (patch: Partial<CallView> = {}): CallView => ({
  id: 'room',
  groupId: 7,
  productId: 10,
  accountId: 20,
  callerId: 1,
  isGroup: true,
  members: [1, 2, 3, 4].map(userId => ({ userId, name: `Member ${userId}` })),
  participants: [{ userId: 1, joinId: 'one' }],
  owned: true,
  state: 'Connected',
  version: 1,
  createdAt: new Date().toISOString(),
  connectedAt: new Date().toISOString(),
  ...patch,
});
const mic = () => ({ kind: 'audio', enabled: true, onended: null, stop: jest.fn() }) as unknown as MediaStreamTrack;
const stream = (track: MediaStreamTrack) =>
  ({
    getTracks: () => [track],
    getAudioTracks: () => (track.kind === 'audio' ? [track] : []),
    getVideoTracks: () => (track.kind === 'video' ? [track] : []),
  }) as unknown as MediaStream;
class Hub {
  handlers = new Map<string, Function>();
  joins = 0;
  invoke = jest.fn(async (method: string, ..._args: unknown[]): Promise<any> => {
    if (method === 'CallGroupAccept')
      return view({
        callerId: 2,
        version: 4,
        participants: [
          { userId: 1, joinId: 'one' },
          { userId: 2, joinId: 'two' },
        ],
      });
    if (method === 'CallGroupJoin') return view({ version: ++this.joins === 1 ? 1 : 6 });
    if (method === 'CallGroupState') return view({ owned: false });
    if (method === 'CallCredentials')
      return {
        iceServers: [{ urls: 'turn:turn.cloudflare.com:3478', username: 'temporary', credential: 'ephemeral' }],
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      };
    if (method === 'CallAction')
      return view({ owned: false, version: 5, participants: [{ userId: 2, joinId: 'two' }] });
    if (method === 'CallResume') return view({ version: 8 });
  });
  on(name: string, handler: Function) {
    this.handlers.set(name, handler);
  }
  off(name: string) {
    this.handlers.delete(name);
  }
  emit(v: CallView) {
    this.handlers.get('GroupCallState')?.(v);
  }
}
let peers: FakePeer[];
class FakePeer {
  signalingState = 'stable';
  connectionState = 'new';
  remoteDescription: any;
  localDescription: any;
  ontrack: any;
  onicecandidate: any;
  onconnectionstatechange: any;
  addTrack = jest.fn();
  close = jest.fn();
  getReceivers = () => [];
  transceivers: any[] = [];
  addTransceiver = jest.fn((_kind: string, init: any) => {
    const slot = {
      mid: String(this.transceivers.length + 1),
      direction: init.direction,
      sender: {
        replaceTrack: jest.fn(async (_track: MediaStreamTrack | null) => {}),
        getParameters: () => ({ encodings: [{}] }),
        setParameters: jest.fn(async () => {}),
      },
    };
    this.transceivers.push(slot);
    return slot;
  });
  getTransceivers = () => this.transceivers;
  createOffer = jest.fn(async () => ({ type: 'offer', sdp: 'v=0' }));
  createAnswer = jest.fn(async () => ({ type: 'answer', sdp: 'v=0' }));
  setLocalDescription = jest.fn(async (d: any) => {
    this.localDescription = d;
  });
  setRemoteDescription = jest.fn(async (d: any) => {
    this.remoteDescription = d;
    if (d.type === 'offer' && !this.transceivers.length && d.sdp.includes('m=video')) {
      this.addTransceiver('video', { direction: 'recvonly' });
      this.addTransceiver('video', { direction: 'recvonly' });
    }
  });
  addIceCandidate = jest.fn(async () => {});
  setConfiguration = jest.fn();
  constructor(public config: RTCConfiguration) {
    peers.push(this);
  }
}
const flush = async () => {
  for (let i = 0; i < 50; i++) await Promise.resolve();
};
let hub: Hub, manager: GroupVoiceCallManager, track: MediaStreamTrack;
beforeEach(async () => {
  jest.useFakeTimers();
  peers = [];
  track = mic();
  hub = new Hub();
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
  Object.defineProperty(global, 'crypto', {
    configurable: true,
    value: { randomUUID: () => '01234567-0123-0123-0123-012345678901' },
  });
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: jest.fn(async () => stream(track)) },
  });
  Object.defineProperty(global, 'MediaStream', {
    configurable: true,
    value: function (tracks: MediaStreamTrack[]) {
      return {
        getTracks: () => tracks,
        getVideoTracks: () => tracks.filter(t => t.kind === 'video'),
        getAudioTracks: () => tracks.filter(t => t.kind === 'audio'),
      };
    },
  });
  Object.defineProperty(global, 'RTCPeerConnection', { configurable: true, value: FakePeer });
  manager = new GroupVoiceCallManager(hub, 1, 20, 10, () => false);
  await manager.setOnline(true);
});
afterEach(() => {
  manager.dispose();
  jest.useRealTimers();
});

test('discovers ongoing group calls without acquiring the microphone', async () => {
  await manager.watch(7);
  expect(manager.getSnapshot().calls[7].id).toBe('room');
  expect(manager.getSnapshot().call).toBeNull();
  expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
});
test('late joining creates relay audio peers sharing one microphone; leaving one peer preserves the others', async () => {
  await manager.join(7);
  hub.emit(
    view({
      version: 2,
      participants: [
        { userId: 1, joinId: 'one' },
        { userId: 2, joinId: 'two' },
        { userId: 3, joinId: 'three' },
      ],
    }),
  );
  await flush();
  expect(peers).toHaveLength(2);
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);
  peers.forEach(p => {
    expect(p.config.iceTransportPolicy).toBe('relay');
    expect(p.addTrack).toHaveBeenCalledWith(track, expect.anything());
  });
  manager.toggleMute();
  expect(track.enabled).toBe(false);
  hub.emit(
    view({
      version: 3,
      participants: [
        { userId: 1, joinId: 'one' },
        { userId: 3, joinId: 'three' },
      ],
    }),
  );
  await flush();
  expect(peers[0].close).toHaveBeenCalled();
  expect(peers[1].close).not.toHaveBeenCalled();
  expect(track.stop).not.toHaveBeenCalled();
  hub.emit(
    view({
      version: 4,
      participants: [
        { userId: 1, joinId: 'one' },
        { userId: 2, joinId: 'two-again' },
        { userId: 3, joinId: 'three' },
      ],
    }),
  );
  await flush();
  expect(peers).toHaveLength(3);
  expect(peers[1].close).not.toHaveBeenCalled();
});
test('leaving keeps the active room joinable and rejoining captures a fresh microphone', async () => {
  await manager.join(7);
  await manager.leave();
  expect(track.stop).toHaveBeenCalled();
  expect(manager.getSnapshot().call).toBeNull();
  expect(manager.getSnapshot().calls[7].participants).toHaveLength(1);
  await manager.join(7);
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(2);
  expect(manager.getSnapshot().call?.id).toBe('room');
});
test('late permission results after disposal are stopped without joining', async () => {
  let resolve!: (value: MediaStream) => void;
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockImplementation(
    () =>
      new Promise(r => {
        resolve = r;
      }),
  );
  const pending = manager.join(7);
  manager.dispose();
  resolve(stream(track));
  await pending;
  expect(track.stop).toHaveBeenCalled();
  expect(hub.invoke.mock.calls.some(c => c[0] === 'CallGroupJoin')).toBe(false);
});
test('reconnection resumes the same room ownership and logout releases media', async () => {
  await manager.join(7);
  await manager.setOnline(false);
  await manager.setOnline(true);
  expect(hub.invoke).toHaveBeenCalledWith('CallResume', 'room', expect.any(String));
  manager.dispose();
  expect(track.stop).toHaveBeenCalled();
  expect(hub.handlers.size).toBe(0);
});
test('declined microphone permission leaves no room reservation and allows retry', async () => {
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockRejectedValueOnce(
    new DOMException('denied', 'NotAllowedError'),
  );
  await manager.join(7);
  expect(manager.getSnapshot().busy).toBe(false);
  expect(manager.getSnapshot().call).toBeNull();
  await manager.join(7);
  expect(manager.getSnapshot().call?.owned).toBe(true);
});

test('an active direct call blocks group joining before microphone capture', async () => {
  manager.dispose();
  manager = new GroupVoiceCallManager(hub, 1, 20, 10, () => true);
  await manager.setOnline(true);
  await manager.join(7);
  expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
  expect(hub.invoke.mock.calls.some(c => c[0] === 'CallGroupJoin')).toBe(false);
});

test('an active group call blocks joining another group', async () => {
  await manager.join(7);
  await manager.join(8);
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);
  expect(hub.invoke.mock.calls.filter(c => c[0] === 'CallGroupJoin')).toHaveLength(1);
  expect(manager.getSnapshot().call?.groupId).toBe(7);
});
test('stale join signals and wrong tenant events cannot change live peers', async () => {
  await manager.join(7);
  hub.emit(view({ accountId: 99, version: 2 }));
  hub.emit(
    view({
      version: 2,
      participants: [
        { userId: 1, joinId: 'one' },
        { userId: 2, joinId: 'two' },
      ],
    }),
  );
  await flush();
  hub.handlers.get('GroupCallSignal')?.({
    callId: 'room',
    targetUserId: 1,
    targetJoinId: 'one',
    fromUserId: 2,
    fromJoinId: 'old-two',
    sequence: 1,
    kind: 'answer',
    sdp: 'v=0',
  });
  await flush();
  expect(peers[0].setRemoteDescription).not.toHaveBeenCalled();
  expect(manager.getSnapshot().call?.accountId).toBe(20);
});

test('rejoining waits for an in-flight leave so the old leave cannot remove the new membership', async () => {
  await manager.join(7);
  const original = hub.invoke.getMockImplementation()!;
  let resolve!: (value: CallView) => void;
  hub.invoke.mockImplementation((method, ...args) =>
    method === 'CallAction'
      ? new Promise(r => {
          resolve = r;
        })
      : original(method, ...args),
  );
  const leaving = manager.leave();
  await manager.join(7);
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);
  resolve(view({ version: 5, owned: false }));
  await leaving;
  await manager.join(7);
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(2);
});

const videoTrack = () =>
  ({ kind: 'video', enabled: true, onended: null, stop: jest.fn() }) as unknown as MediaStreamTrack;
function joinPeers() {
  hub.emit(
    view({
      version: 2,
      participants: [
        { userId: 1, joinId: 'one' },
        { userId: 2, joinId: 'two' },
        { userId: 3, joinId: 'three' },
      ],
    }),
  );
}

test('camera and screen share independent reserved video tracks to every peer without recreating audio', async () => {
  const camera = videoTrack(),
    screen = videoTrack();
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockImplementation(async c =>
    c.audio === false ? stream(camera) : stream(track),
  );
  Object.assign(navigator.mediaDevices, { getDisplayMedia: jest.fn(async () => stream(screen)) });
  await manager.join(7);
  joinPeers();
  await flush();
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1); // Joining never opens the camera.
  await manager.toggleCamera();
  await manager.toggleScreen();
  await flush();
  expect(peers).toHaveLength(2);
  peers.forEach(peer => {
    expect(peer.addTransceiver).toHaveBeenCalledTimes(2);
    expect(peer.transceivers[0].sender.replaceTrack).toHaveBeenLastCalledWith(screen);
    expect(peer.transceivers[1].sender.replaceTrack).toHaveBeenLastCalledWith(camera);
    expect(peer.addTrack).toHaveBeenCalledTimes(1);
    expect(peer.close).not.toHaveBeenCalled();
  });
  await manager.toggleCamera();
  expect(camera.stop).toHaveBeenCalled();
  expect(screen.stop).not.toHaveBeenCalled();
  expect(track.stop).not.toHaveBeenCalled();
  expect(manager.getSnapshot().localScreen).not.toBeNull();
  screen.onended?.(new Event('ended'));
  await flush();
  expect(manager.getSnapshot().localScreen).toBeNull();
  peers.forEach(peer => expect(peer.transceivers[0].sender.replaceTrack).toHaveBeenLastCalledWith(null));
});

test('a late participant receives already enabled camera and screen tracks', async () => {
  const camera = videoTrack(),
    screen = videoTrack();
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockImplementation(async c =>
    c.audio === false ? stream(camera) : stream(track),
  );
  Object.assign(navigator.mediaDevices, { getDisplayMedia: jest.fn(async () => stream(screen)) });
  await manager.join(7);
  await manager.toggleCamera();
  await manager.toggleScreen();
  joinPeers();
  await flush();
  expect(peers).toHaveLength(2);
  peers.forEach(peer => {
    expect(peer.transceivers[0].sender.replaceTrack).toHaveBeenLastCalledWith(screen);
    expect(peer.transceivers[1].sender.replaceTrack).toHaveBeenLastCalledWith(camera);
  });
});

test('the answerer binds offered camera/screen m-lines before answering and never adds competing slots', async () => {
  manager.dispose();
  manager = new GroupVoiceCallManager(hub, 3, 20, 10, () => false);
  await manager.setOnline(true);
  const camera = videoTrack();
  const original = hub.invoke.getMockImplementation()!;
  hub.invoke.mockImplementation((method, ...args) =>
    method === 'CallGroupJoin'
      ? Promise.resolve(
          view({
            version: 3,
            participants: [
              { userId: 1, joinId: 'one' },
              { userId: 3, joinId: 'three' },
            ],
          }),
        )
      : original(method, ...args),
  );
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockImplementation(async c =>
    c.audio === false ? stream(camera) : stream(track),
  );
  await manager.join(7);
  await manager.toggleCamera();
  hub.handlers.get('GroupCallSignal')?.({
    callId: 'room',
    targetUserId: 3,
    targetJoinId: 'three',
    fromUserId: 1,
    fromJoinId: 'one',
    sequence: 1,
    kind: 'offer',
    sdp: 'v=0\r\nm=audio 9 RTP/SAVPF 111\r\na=mid:0\r\nm=video 9 RTP/SAVPF 96\r\na=mid:1\r\nm=video 9 RTP/SAVPF 96\r\na=mid:2\r\n',
  });
  await flush();
  expect(peers[0].transceivers).toHaveLength(2);
  expect(peers[0].transceivers[1].direction).toBe('sendrecv');
  expect(peers[0].transceivers[1].sender.replaceTrack).toHaveBeenLastCalledWith(camera);
  expect(peers[0].createAnswer).toHaveBeenCalled();
});

test('remote camera and screen metadata stay separate and stale join metadata is ignored', async () => {
  await manager.join(7);
  joinPeers();
  await flush();
  const signal = (sequence: number, kind: string, sdpMid: string, sharing: boolean, fromJoinId = 'two') =>
    hub.handlers.get('GroupCallSignal')?.({
      callId: 'room',
      targetUserId: 1,
      targetJoinId: 'one',
      fromUserId: 2,
      fromJoinId,
      sequence,
      kind,
      sdpMid,
      sharing,
    });
  const camera = videoTrack(),
    screen = videoTrack();
  peers[0].ontrack({ track: camera, transceiver: peers[0].transceivers[1] });
  peers[0].ontrack({ track: screen, transceiver: peers[0].transceivers[0] });
  signal(1, 'camera', '2', true);
  signal(2, 'screen', '1', true);
  await flush();
  expect(manager.getSnapshot().video[0]).toMatchObject({ cameraEnabled: true, sharing: true });
  expect(manager.getSnapshot().video[0].camera?.getVideoTracks()).toContain(camera);
  signal(3, 'camera', '2', false, 'stale-join');
  await flush();
  expect(manager.getSnapshot().video[0].cameraEnabled).toBe(true);
  signal(4, 'camera', '2', false);
  await flush();
  expect(manager.getSnapshot().video[0]).toMatchObject({ cameraEnabled: false, sharing: true });
});

test.each(['camera', 'screen'] as const)(
  'a late %s permission result after leaving is stopped without reviving the call',
  async kind => {
    await manager.join(7);
    let resolve!: (value: MediaStream) => void;
    const capture = jest.fn(
      () =>
        new Promise<MediaStream>(r => {
          resolve = r;
        }),
    );
    if (kind === 'camera') (navigator.mediaDevices.getUserMedia as jest.Mock).mockImplementation(capture);
    else Object.assign(navigator.mediaDevices, { getDisplayMedia: capture });
    const pending = kind === 'camera' ? manager.toggleCamera() : manager.toggleScreen();
    await manager.leave();
    const captured = videoTrack();
    resolve(stream(captured));
    await pending;
    expect(captured.stop).toHaveBeenCalled();
    expect(manager.getSnapshot().call).toBeNull();
    expect(manager.getSnapshot().localCamera).toBeNull();
    expect(manager.getSnapshot().localScreen).toBeNull();
  },
);

test('camera denial keeps microphone and all existing connections running', async () => {
  await manager.join(7);
  joinPeers();
  await flush();
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockRejectedValueOnce(
    new DOMException('denied', 'NotAllowedError'),
  );
  await manager.toggleCamera();
  expect(manager.getSnapshot().error).toMatch(/Kamera izni/);
  expect(track.stop).not.toHaveBeenCalled();
  peers.forEach(peer => expect(peer.close).not.toHaveBeenCalled());
});

test('pagehide releases the exact membership and synchronously stops all captures', async () => {
  manager.dispose();
  const lifecycle = { recover: jest.fn(async () => {}), remember: jest.fn(), release: jest.fn() };
  manager = new GroupVoiceCallManager(hub, 1, 20, 10, () => false, lifecycle);
  await manager.setOnline(true);
  const camera = videoTrack();
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockImplementation(async c =>
    c.audio === false ? stream(camera) : stream(track),
  );
  await manager.join(7);
  await manager.toggleCamera();
  expect(lifecycle.remember).toHaveBeenCalledWith('room', 'one');
  manager.leaveForPageHide();
  expect(lifecycle.release).toHaveBeenCalledTimes(1);
  expect(camera.stop).toHaveBeenCalled();
  expect(track.stop).toHaveBeenCalled();
  expect(manager.getSnapshot().call).toBeNull();
});

test('failed reload cleanup can be retried without being mistaken for another active tab', async () => {
  manager.dispose();
  const lifecycle = {
    recover: jest.fn().mockRejectedValueOnce(new Error('temporary')).mockResolvedValue(undefined),
    remember: jest.fn(),
    release: jest.fn(),
  };
  manager = new GroupVoiceCallManager(hub, 1, 20, 10, () => false, lifecycle);
  await manager.setOnline(true);
  expect(manager.getSnapshot().cleanupPending).toBe(true);
  expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
  await manager.join(7);
  expect(manager.getSnapshot().cleanupPending).toBe(false);
  expect(manager.getSnapshot().call?.owned).toBe(true);
});

const invitation = (patch: Partial<CallView> = {}) =>
  view({ callerId: 2, owned: false, participants: [{ userId: 2, joinId: 'two' }], ...patch });

test('new group calls invite other members without requesting microphone permission', () => {
  hub.emit(invitation());
  expect(manager.getSnapshot().incoming?.id).toBe('room');
  expect(manager.getSnapshot().call).toBeNull();
  expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
});

test('declining a group invitation dismisses it without leaving or ending the meeting and allows later joining', async () => {
  hub.emit(invitation());
  await manager.declineIncoming();
  expect(hub.invoke).toHaveBeenCalledWith('CallAction', 'room', 'reject', null);
  expect(hub.invoke.mock.calls.some(c => c[0] === 'CallAction' && (c[2] === 'end' || c[2] === 'fail'))).toBe(false);
  expect(manager.getSnapshot().incoming).toBeNull();
  expect(manager.getSnapshot().calls[7].state).toBe('Connected');
  hub.emit(invitation({ version: 6 }));
  expect(manager.getSnapshot().incoming).toBeNull();
  hub.invoke.mockResolvedValueOnce(view({ version: 7 }));
  await manager.join(7);
  expect(manager.getSnapshot().call?.owned).toBe(true);
});

test('accept joins the specific invited meeting with the camera off', async () => {
  hub.emit(invitation());
  await manager.acceptIncoming();
  await flush();
  expect(hub.invoke).toHaveBeenCalledWith('CallGroupAccept', 'room', expect.any(String));
  expect(manager.getSnapshot().call?.owned).toBe(true);
  expect(manager.getSnapshot().incoming).toBeNull();
  expect(manager.getSnapshot().localCamera).toBeNull();
  expect(manager.getSnapshot().localScreen).toBeNull();
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith(expect.objectContaining({ video: false }));
});

test('decline during microphone permission cancels the pending acceptance', async () => {
  let resolve!: (value: MediaStream) => void;
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockImplementation(
    () =>
      new Promise(r => {
        resolve = r;
      }),
  );
  hub.emit(invitation());
  const accepting = manager.acceptIncoming();
  await manager.declineIncoming();
  resolve(stream(track));
  await accepting;
  expect(track.stop).toHaveBeenCalled();
  expect(manager.getSnapshot().incoming).toBeNull();
  expect(manager.getSnapshot().call).toBeNull();
  expect(hub.invoke.mock.calls.some(c => c[0] === 'CallGroupAccept')).toBe(false);
});

test('expired calls, the caller and an existing membership never ring', () => {
  hub.emit(view());
  expect(manager.getSnapshot().incoming).toBeNull();
  hub.emit(invitation({ version: 2, invitationDismissed: true }));
  expect(manager.getSnapshot().incoming).toBeNull();
  hub.emit(invitation({ version: 3, participants: [{ userId: 1, joinId: 'other-tab' }] }));
  expect(manager.getSnapshot().incoming).toBeNull();
  hub.emit(invitation({ id: 'expired', version: 1, createdAt: new Date(Date.now() - 120000).toISOString() }));
  expect(manager.getSnapshot().incoming).toBeNull();
});

test('invitation timeout closes only the notification and a new meeting can ring again', () => {
  hub.emit(invitation({ invitationExpiresAt: new Date(Date.now() + 1000).toISOString() }));
  jest.advanceTimersByTime(1001);
  expect(manager.getSnapshot().incoming).toBeNull();
  expect(manager.getSnapshot().calls[7].state).toBe('Connected');
  hub.emit(invitation({ id: 'new-meeting' }));
  expect(manager.getSnapshot().incoming?.id).toBe('new-meeting');
});

test('reject in another tab and meeting end both clear the incoming notification', () => {
  hub.emit(invitation());
  hub.emit(invitation({ version: 2, invitationDismissed: true }));
  expect(manager.getSnapshot().incoming).toBeNull();
  hub.emit(invitation({ id: 'next-meeting' }));
  expect(manager.getSnapshot().incoming).not.toBeNull();
  hub.emit(invitation({ id: 'next-meeting', version: 2, state: 'Ended' }));
  expect(manager.getSnapshot().incoming).toBeNull();
});

test('a meeting ending during microphone permission cannot create a replacement call', async () => {
  let resolve!: (value: MediaStream) => void;
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockImplementation(
    () =>
      new Promise(r => {
        resolve = r;
      }),
  );
  hub.emit(invitation());
  const accepting = manager.acceptIncoming();
  hub.emit(invitation({ version: 2, state: 'Ended' }));
  resolve(stream(track));
  await accepting;
  expect(track.stop).toHaveBeenCalled();
  expect(hub.invoke.mock.calls.some(c => c[0] === 'CallGroupAccept' || c[0] === 'CallGroupJoin')).toBe(false);
});

test('mute/unmute is sent to every peer and current mute is announced to late participants', async () => {
  await manager.join(7);
  manager.toggleMute();
  joinPeers();
  await flush();
  peers.forEach(peer => {
    peer.connectionState = 'connected';
    peer.onconnectionstatechange();
  });
  await flush();
  for (const id of [2, 3])
    expect(hub.invoke).toHaveBeenCalledWith(
      'CallSignal',
      expect.objectContaining({ kind: 'microphone', muted: true, targetUserId: id, fromJoinId: 'one' }),
    );
  manager.toggleMute();
  await flush();
  for (const id of [2, 3])
    expect(hub.invoke).toHaveBeenCalledWith(
      'CallSignal',
      expect.objectContaining({ kind: 'microphone', muted: false, targetUserId: id }),
    );
  expect(peers).toHaveLength(2);
  expect(track.stop).not.toHaveBeenCalled();
});

test('group mute indicators are per participant and ignore metadata from an old membership', async () => {
  await manager.join(7);
  joinPeers();
  await flush();
  const signal = (sequence: number, muted: boolean, fromJoinId = 'two') =>
    hub.handlers.get('GroupCallSignal')?.({
      callId: 'room',
      sequence,
      kind: 'microphone',
      muted,
      targetUserId: 1,
      targetJoinId: 'one',
      fromUserId: 2,
      fromJoinId,
    });
  signal(1, true);
  await flush();
  expect(manager.getSnapshot().video.find(v => v.userId === 2)?.muted).toBe(true);
  expect(manager.getSnapshot().video.find(v => v.userId === 3)?.muted).toBeUndefined();
  expect(track.enabled).toBe(true);
  signal(2, false, 'old-two');
  await flush();
  expect(manager.getSnapshot().video.find(v => v.userId === 2)?.muted).toBe(true);
  signal(3, false);
  await flush();
  expect(manager.getSnapshot().video.find(v => v.userId === 2)?.muted).toBe(false);
  hub.emit(
    view({
      version: 3,
      participants: [
        { userId: 1, joinId: 'one' },
        { userId: 3, joinId: 'three' },
      ],
    }),
  );
  await flush();
  expect(manager.getSnapshot().video.find(v => v.userId === 2)).toBeUndefined();
});

test('switching microphones mid-call swaps the outgoing audio track on every peer without new connections', async () => {
  await manager.join(7);
  hub.emit(
    view({
      version: 2,
      participants: [
        { userId: 1, joinId: 'one' },
        { userId: 2, joinId: 'two' },
      ],
    }),
  );
  await flush();
  const audioSlot = {
    mid: 'a',
    sender: { track, replaceTrack: jest.fn(async () => {}) },
    receiver: { track: { kind: 'audio' } },
  };
  peers[0].transceivers.unshift(audioSlot);
  const next = mic();
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockResolvedValueOnce(stream(next));
  manager.toggleMute();
  await manager.selectMicrophone('usb-mic');
  await flush();
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenLastCalledWith({
    audio: expect.objectContaining({ deviceId: { exact: 'usb-mic' } }),
    video: false,
  });
  expect(audioSlot.sender.replaceTrack).toHaveBeenCalledWith(next);
  expect(next.enabled).toBe(false); // the mute state carries over to the new device
  expect(track.stop).toHaveBeenCalled();
  expect(peers).toHaveLength(1);
  expect(manager.getSnapshot().microphoneDeviceId).toBe('usb-mic');
  expect(manager.getSnapshot().localMicrophone?.getAudioTracks()[0]).toBe(next);
});

test('a remembered microphone that was unplugged falls back to the default device when joining', async () => {
  manager.setPreferredDevices({ microphone: 'gone' });
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockRejectedValueOnce(
    new DOMException('missing', 'OverconstrainedError'),
  );
  await manager.join(7);
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(2);
  expect((navigator.mediaDevices.getUserMedia as jest.Mock).mock.calls[1][0].audio.deviceId).toBeUndefined();
  expect(manager.getSnapshot().call?.owned).toBe(true);
  expect(manager.getSnapshot().microphoneDeviceId).toBe('');
});

test('a denied microphone explains the permission instead of a generic join failure', async () => {
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockRejectedValueOnce(
    new DOMException('denied', 'NotAllowedError'),
  );
  await manager.join(7);
  expect(manager.getSnapshot().error).toBe('Mikrofon izni verilmedi. Tarayıcı izinlerini kontrol edin.');
});

test('camera failures are told apart by cause', () => {
  const failure = (name: string) => new DOMException('x', name);
  expect(cameraErrorMessage(failure('NotAllowedError'))).toMatch(/^Kamera izni verilmedi/);
  expect(cameraErrorMessage(failure('NotFoundError'))).toMatch(/^Kamera bulunamadı/);
  expect(cameraErrorMessage(failure('NotReadableError'))).toMatch(/başka bir uygulama/);
  expect(cameraErrorMessage(new Error('boom'))).toMatch(/^Kamera açılamadı/);
  expect(microphoneErrorMessage(new Error('network'))).toBeNull();
});

test('a raised hand is sent to every peer, announced to late joiners and received per participant', async () => {
  await manager.join(7);
  manager.toggleHand();
  joinPeers();
  await flush();
  expect(manager.getSnapshot().handRaised).toBe(true);
  peers.forEach(peer => {
    peer.connectionState = 'connected';
    peer.onconnectionstatechange();
  });
  await flush();
  for (const id of [2, 3])
    expect(hub.invoke).toHaveBeenCalledWith(
      'CallSignal',
      expect.objectContaining({ kind: 'hand', sharing: true, targetUserId: id }),
    );
  manager.toggleHand();
  await flush();
  for (const id of [2, 3])
    expect(hub.invoke).toHaveBeenCalledWith(
      'CallSignal',
      expect.objectContaining({ kind: 'hand', sharing: false, targetUserId: id }),
    );
  hub.handlers.get('GroupCallSignal')?.({
    callId: 'room',
    sequence: 50,
    kind: 'hand',
    sharing: true,
    targetUserId: 1,
    targetJoinId: 'one',
    fromUserId: 2,
    fromJoinId: 'two',
  });
  await flush();
  expect(manager.getSnapshot().video.find(v => v.userId === 2)?.handRaised).toBe(true);
  await manager.leave();
  expect(manager.getSnapshot().handRaised).toBe(false);
});

test('a declined invitation shows again only when the member is rung again', async () => {
  const first = new Date(Date.now() + 30000).toISOString();
  hub.emit(invitation({ invitationExpiresAt: first }));
  await manager.declineIncoming();
  hub.emit(invitation({ version: 6, invitationExpiresAt: first }));
  expect(manager.getSnapshot().incoming).toBeNull();
  hub.emit(invitation({ version: 7, invitationExpiresAt: new Date(Date.now() + 45000).toISOString() }));
  expect(manager.getSnapshot().incoming?.id).toBe('room');
});

test('a participant can ring a member again; a refused ring reports an error', async () => {
  await manager.join(7);
  await manager.ring(3);
  expect(hub.invoke).toHaveBeenCalledWith('CallGroupRing', 'room', 3);
  hub.invoke.mockRejectedValueOnce(new Error('Bu kişi az önce çağrıldı.'));
  await manager.ring(3);
  expect(manager.getSnapshot().error).toBe('Kişi tekrar çağrılamadı. Biraz sonra yeniden deneyin.');
});
