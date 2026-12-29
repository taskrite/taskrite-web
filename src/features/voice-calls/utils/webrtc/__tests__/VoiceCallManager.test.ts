import { VoiceCallManager } from '../VoiceCallManager';
import { relayServers } from '../relayCredentials';
import type { CallSignal, CallView } from '@/features/voice-calls/types';

const relay = {
  urls: ['stun:stun.cloudflare.com:3478', 'turn:turn.cloudflare.com:3478?transport=udp'],
  username: 'temporary',
  credential: 'ephemeral',
};
const call = (patch: Partial<CallView> = {}): CallView => ({
  id: 'call-1',
  groupId: 7,
  productId: 10,
  accountId: 20,
  callerId: 1,
  members: [
    { userId: 1, name: 'Alice' },
    { userId: 2, name: 'Bob' },
  ],
  state: 'Ringing',
  createdAt: new Date().toISOString(),
  connectedAt: null,
  owned: true,
  version: 1,
  ...patch,
});
class Transport {
  listeners = new Map<string, Function>();
  invoke = jest.fn(async (method: string, ...args: unknown[]): Promise<any> => {
    if (method === 'CallRegister') return { enabled: true, status: 'Available', reason: '', version: 1 };
    if (method === 'CallStart') return call();
    if (method === 'CallCredentials')
      return { iceServers: [relay], expiresAt: new Date(Date.now() + 3600000).toISOString() };
    if (method === 'CallAction')
      return call({
        state: args[1] === 'accept' ? 'Connecting' : args[1] === 'connected' ? 'Connected' : 'Ended',
        version: 3,
      });
    if (method === 'CallResume') return call({ state: 'Connected', version: 5 });
  });
  on(name: string, listener: Function) {
    this.listeners.set(name, listener);
  }
  off(name: string) {
    this.listeners.delete(name);
  }
  emit(name: string, data: unknown) {
    this.listeners.get(name)?.(data);
  }
}
function track(kind = 'audio') {
  return { kind, enabled: true, stop: jest.fn(), onended: null, contentHint: '' } as unknown as MediaStreamTrack;
}
function stream(tracks: MediaStreamTrack[]) {
  return {
    getTracks: () => tracks,
    getAudioTracks: () => tracks.filter(t => t.kind === 'audio'),
    getVideoTracks: () => tracks.filter(t => t.kind === 'video'),
  } as unknown as MediaStream;
}
let peers: FakePeer[];
class FakePeer {
  signalingState = 'stable';
  connectionState = 'new';
  currentRemoteDescription: any = null;
  remoteDescription: any = null;
  localDescription: any = null;
  onicecandidate: any;
  onconnectionstatechange: any;
  ontrack: any;
  onnegotiationneeded: any;
  sender = {
    replaceTrack: jest.fn(async () => {}),
    getParameters: () => ({ encodings: [{}] }),
    setParameters: jest.fn(async () => {}),
  };
  addTrack = jest.fn();
  addTransceiver = jest.fn(() => ({ sender: this.sender }));
  close = jest.fn();
  getReceivers = () => [];
  createOffer = jest.fn(async () => ({ type: 'offer', sdp: 'v=0\r\n' }));
  createAnswer = jest.fn(async () => ({ type: 'answer', sdp: 'v=0\r\n' }));
  setLocalDescription = jest.fn(async description => {
    this.localDescription = description;
  });
  setRemoteDescription = jest.fn(async description => {
    this.remoteDescription = this.currentRemoteDescription = description;
  });
  addIceCandidate = jest.fn(async () => {});
  setConfiguration = jest.fn();
  constructor(public config: RTCConfiguration) {
    peers.push(this);
  }
}
const flush = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
let hub: Transport, manager: VoiceCallManager, mic: MediaStreamTrack;
beforeEach(async () => {
  jest.useFakeTimers();
  peers = [];
  mic = track();
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
  Object.defineProperty(global, 'crypto', {
    configurable: true,
    value: { randomUUID: () => '01234567-0123-0123-0123-012345678901' },
  });
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: jest.fn(async () => stream([mic])),
      getDisplayMedia: jest.fn(async () => stream([track('video')])),
    },
  });
  Object.defineProperty(global, 'RTCPeerConnection', { configurable: true, value: FakePeer });
  Object.defineProperty(global, 'MediaStream', {
    configurable: true,
    value: function (tracks: MediaStreamTrack[]) {
      return stream(tracks);
    },
  });
  hub = new Transport();
  manager = new VoiceCallManager(hub, 1, 20, 10);
  await manager.setOnline(true);
});
afterEach(() => {
  manager?.dispose();
  jest.useRealTimers();
});

test('accepts only authenticated Cloudflare relay URLs and refuses fallback', () => {
  expect(relayServers([relay])[0].urls).toEqual(['turn:turn.cloudflare.com:3478?transport=udp']);
  expect(() => relayServers([{ urls: 'stun:stun.cloudflare.com' }])).toThrow();
  expect(() => relayServers([{ ...relay, urls: 'turn:turn.cloudflare.com.evil.test' }])).toThrow();
});
test('incoming events are scoped to tenant and product; duplicate and other-tab accepts close ringing', async () => {
  hub.emit('CallState', call({ accountId: 99, callerId: 2, owned: false }));
  expect(manager.getSnapshot().call).toBeNull();
  hub.emit('CallState', call({ callerId: 2, owned: false }));
  expect(manager.getSnapshot().call?.state).toBe('Ringing');
  hub.emit('CallState', call({ callerId: 2, owned: false, state: 'Connecting', version: 2 }));
  expect(manager.getSnapshot().call).toBeNull();
  expect(peers).toHaveLength(0);
});
test('caller sibling tabs never display their own outgoing call as incoming', () => {
  hub.emit('CallState', call({ owned: false }));
  expect(manager.getSnapshot().call).toBeNull();
});

test('an active or pending group call blocks direct start and accept before microphone capture', async () => {
  manager.dispose();
  manager = new VoiceCallManager(hub, 1, 20, 10, () => true);
  await manager.setOnline(true);
  await manager.start(7);
  hub.emit('CallState', call({ owned: false, callerId: 2 }));
  await manager.accept();
  expect(navigator.mediaDevices.getUserMedia).not.toHaveBeenCalled();
  expect(hub.invoke.mock.calls.some(c => c[0] === 'CallStart' || (c[0] === 'CallAction' && c[2] === 'accept'))).toBe(
    false,
  );
});

test.each(['start', 'accept'] as const)(
  'direct %s rechecks group ownership after microphone permission resolves',
  async action => {
    manager.dispose();
    let occupied = false;
    manager = new VoiceCallManager(hub, 1, 20, 10, () => occupied);
    await manager.setOnline(true);
    let resolve!: (value: MediaStream) => void;
    (navigator.mediaDevices.getUserMedia as jest.Mock).mockImplementation(
      () =>
        new Promise(r => {
          resolve = r;
        }),
    );
    if (action === 'accept') hub.emit('CallState', call({ owned: false, callerId: 2 }));
    const pending = action === 'start' ? manager.start(7) : manager.accept();
    occupied = true;
    resolve(stream([mic]));
    await pending;
    expect(mic.stop).toHaveBeenCalled();
    expect(hub.invoke.mock.calls.some(c => c[0] === 'CallStart' || (c[0] === 'CallAction' && c[2] === 'accept'))).toBe(
      false,
    );
  },
);
test('microphone permission denial creates no backend call', async () => {
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
  await manager.start(7);
  expect(manager.getSnapshot().error).toMatch(/Mikrofon izni/);
  expect(hub.invoke.mock.calls.some(c => c[0] === 'CallStart')).toBe(false);
});
test('creates relay-only audio peer and toggles microphone without reconnecting', async () => {
  await manager.start(7);
  hub.emit('CallState', call({ state: 'Connecting', version: 2 }));
  await flush();
  expect(peers).toHaveLength(1);
  expect(peers[0].config.iceTransportPolicy).toBe('relay');
  expect(peers[0].addTrack).toHaveBeenCalledTimes(1);
  manager.toggleMute();
  expect(mic.enabled).toBe(false);
  manager.toggleMute();
  expect(mic.enabled).toBe(true);
  expect(peers[0].close).not.toHaveBeenCalled();
});

test('microphone mute state is signaled and is announced when the peer connects', async () => {
  await manager.start(7);
  manager.toggleMute();
  hub.emit('CallState', call({ state: 'Connecting', version: 2 }));
  await flush();
  peers[0].connectionState = 'connected';
  peers[0].onconnectionstatechange();
  await flush();
  expect(hub.invoke).toHaveBeenCalledWith('CallSignal', expect.objectContaining({ kind: 'microphone', muted: true }));
  manager.toggleMute();
  await flush();
  expect(hub.invoke).toHaveBeenCalledWith('CallSignal', expect.objectContaining({ kind: 'microphone', muted: false }));
  expect(peers).toHaveLength(1);
  expect(mic.stop).not.toHaveBeenCalled();
});

test('remote microphone metadata updates the indicator without changing the local microphone', async () => {
  await manager.start(7);
  hub.emit('CallState', call({ state: 'Connecting', version: 2 }));
  await flush();
  hub.emit('CallSignal', { callId: 'call-1', sequence: 1, kind: 'microphone', muted: true });
  await flush();
  expect(manager.getSnapshot().remoteMuted).toBe(true);
  expect(manager.getSnapshot().muted).toBe(false);
  expect(mic.enabled).toBe(true);
  hub.emit('CallSignal', { callId: 'call-1', sequence: 1, kind: 'microphone', muted: false });
  await flush();
  expect(manager.getSnapshot().remoteMuted).toBe(true);
  hub.emit('CallSignal', { callId: 'call-1', sequence: 2, kind: 'microphone' });
  await flush();
  expect(manager.getSnapshot().remoteMuted).toBe(true);
  hub.emit('CallSignal', { callId: 'call-1', sequence: 3, kind: 'microphone', muted: false });
  await flush();
  expect(manager.getSnapshot().remoteMuted).toBe(false);
  await manager.end();
  expect(manager.getSnapshot().remoteMuted).toBeNull();
});
test('expired TURN credentials fail closed and stop microphone', async () => {
  const original = hub.invoke.getMockImplementation()!;
  hub.invoke.mockImplementation(async (method, ...args) =>
    method === 'CallCredentials'
      ? { iceServers: [relay], expiresAt: new Date(0).toISOString() }
      : original(method, ...args),
  );
  await manager.start(7);
  hub.emit('CallState', call({ state: 'Connecting', version: 2 }));
  await flush();
  expect(peers).toHaveLength(0);
  expect(mic.stop).toHaveBeenCalled();
  expect(manager.getSnapshot().error).toBeTruthy();
});
test('screen replaces only video sender, browser stop is reflected, remote screen is displayed', async () => {
  const screenTrack = track('video');
  (navigator.mediaDevices.getDisplayMedia as jest.Mock).mockResolvedValue(stream([screenTrack]));
  await manager.start(7);
  hub.emit('CallState', call({ state: 'Connecting', version: 2 }));
  await flush();
  peers[0].connectionState = 'connected';
  peers[0].onconnectionstatechange();
  await flush();
  await manager.toggleScreen();
  expect(manager.getSnapshot().sharing).toBe(true);
  expect(navigator.mediaDevices.getDisplayMedia).toHaveBeenCalledWith(
    expect.objectContaining({ audio: false, video: expect.objectContaining({ frameRate: { ideal: 15, max: 15 } }) }),
  );
  expect(peers[0].sender.replaceTrack).toHaveBeenCalledWith(screenTrack);
  expect(mic.stop).not.toHaveBeenCalled();
  screenTrack.onended?.(new Event('ended'));
  await flush();
  expect(manager.getSnapshot().sharing).toBe(false);
  hub.emit('CallSignal', { callId: 'call-1', sequence: 1, kind: 'screen', sharing: true } as CallSignal);
  await flush();
  const remote = track('video');
  peers[0].ontrack({ track: remote });
  expect(manager.getSnapshot().remoteVideo?.getVideoTracks()).toContain(remote);
  expect(manager.getSnapshot().remoteSharing).toBe(true);
});
test('disconnect resumes same owner, route changes keep media, disposal cleans tracks and listeners', async () => {
  await manager.start(7);
  hub.emit('CallState', call({ state: 'Connecting', version: 2 }));
  await flush();
  window.history.pushState({}, '', '/crm/calendar');
  expect(peers[0].close).not.toHaveBeenCalled();
  await manager.setOnline(false);
  expect(manager.getSnapshot().connection).toBe('recovering');
  await manager.setOnline(true);
  await flush();
  expect(hub.invoke).toHaveBeenCalledWith('CallResume', 'call-1', expect.any(String));
  manager.dispose();
  expect(mic.stop).toHaveBeenCalled();
  expect(peers[0].close).toHaveBeenCalled();
  expect(hub.listeners.size).toBe(0);
});
test('late microphone permission grant after logout is stopped', async () => {
  let resolve!: (stream: MediaStream) => void;
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockImplementation(
    () =>
      new Promise(r => {
        resolve = r;
      }),
  );
  const starting = manager.start(7);
  manager.dispose();
  resolve(stream([mic]));
  await starting;
  expect(mic.stop).toHaveBeenCalled();
  expect(hub.invoke.mock.calls.some(c => c[0] === 'CallStart')).toBe(false);
});
test('callee connectivity loss asks caller to restart rather than creating a competing offer', async () => {
  manager.dispose();
  manager = new VoiceCallManager(hub, 2, 20, 10);
  await manager.setOnline(true);
  hub.emit('CallState', call({ callerId: 1, owned: false }));
  await manager.accept();
  await flush();
  peers[0].connectionState = 'failed';
  peers[0].onconnectionstatechange();
  jest.advanceTimersByTime(1);
  await flush();
  expect(hub.invoke).toHaveBeenCalledWith('CallSignal', expect.objectContaining({ kind: 'restart' }));
  expect(peers[0].createOffer).not.toHaveBeenCalled();
});
test('registering after reconnect preserves a pending incoming invitation sent by server', async () => {
  await manager.setOnline(false);
  const original = hub.invoke.getMockImplementation()!;
  hub.invoke.mockImplementation(async (method, ...args) => {
    if (method === 'CallRegister') {
      hub.emit('CallState', call({ callerId: 2, owned: false }));
      return { enabled: true, status: 'Available', reason: '', version: 1 };
    }
    return original(method, ...args);
  });
  await manager.setOnline(true);
  expect(manager.getSnapshot().call?.state).toBe('Ringing');
});
test('a failed old start cannot clear a new call after cancellation', async () => {
  let reject!: (error: Error) => void;
  const original = hub.invoke.getMockImplementation()!;
  let starts = 0;
  hub.invoke.mockImplementation(async (method, ...args) => {
    if (method === 'CallStart') {
      if (++starts === 1)
        return new Promise((_, fail) => {
          reject = fail;
        });
      return call({ id: 'call-2' });
    }
    return original(method, ...args);
  });
  const old = manager.start(7);
  await flush();
  await manager.end();
  await manager.start(7);
  reject(new Error('old request failed'));
  await old;
  expect(manager.getSnapshot().call?.id).toBe('call-2');
  expect(manager.getSnapshot().error).toBeNull();
});
test('late credential failure from an ended peer cannot terminate the next call', async () => {
  let reject!: (error: Error) => void;
  const original = hub.invoke.getMockImplementation()!;
  let starts = 0;
  hub.invoke.mockImplementation(async (method, ...args) => {
    if (method === 'CallStart') return call({ id: ++starts === 1 ? 'call-1' : 'call-2' });
    if (method === 'CallCredentials')
      return new Promise((_, fail) => {
        reject = fail;
      });
    return original(method, ...args);
  });
  await manager.start(7);
  hub.emit('CallState', call({ state: 'Connecting', version: 2 }));
  await flush();
  await manager.end();
  await manager.start(7);
  reject(new Error('old credentials failed'));
  await flush();
  expect(manager.getSnapshot().call?.id).toBe('call-2');
  expect(manager.getSnapshot().error).toBeNull();
});
test('quota kill event closes peer and media, blocks new start, and ignores older enabled state', async () => {
  await manager.start(7);
  hub.emit('CallState', call({ state: 'Connecting', version: 2 }));
  await flush();
  hub.emit('CallAvailability', { enabled: false, status: 'Blocked', reason: 'quota_exceeded', version: 3 });
  expect(mic.stop).toHaveBeenCalled();
  expect(peers[0].close).toHaveBeenCalled();
  expect(manager.getSnapshot().enabled).toBe(false);
  expect(manager.getSnapshot().error).toMatch(/kotası/);
  hub.emit('CallAvailability', { enabled: true, status: 'Available', reason: '', version: 2 });
  expect(manager.getSnapshot().enabled).toBe(false);
  const starts = hub.invoke.mock.calls.filter(c => c[0] === 'CallStart').length;
  await manager.start(7);
  expect(hub.invoke.mock.calls.filter(c => c[0] === 'CallStart')).toHaveLength(starts);
});
test('manual and telemetry closures stop incoming dialog and require a verified enabled event to reopen', () => {
  hub.emit('CallState', call({ callerId: 2, owned: false }));
  hub.emit('CallAvailability', {
    enabled: false,
    status: 'TelemetryUnavailable',
    reason: 'telemetry_unavailable',
    version: 2,
  });
  expect(manager.getSnapshot().call).toBeNull();
  expect(manager.getSnapshot().error).toMatch(/doğrulanıyor/);
  hub.emit('CallAvailability', { enabled: true, status: 'Available', reason: '', version: 3 });
  expect(manager.getSnapshot().enabled).toBe(true);
});
