import { VoiceCallManager } from '../VoiceCallManager';
import type { CallView } from '@/features/voice-calls/types';

const call: CallView = {
  id: 'camera-call',
  groupId: 7,
  productId: 10,
  accountId: 20,
  callerId: 1,
  owned: true,
  state: 'Connecting',
  version: 2,
  createdAt: '2026-10-27T10:00:00Z',
  connectedAt: '2026-10-27T10:00:01Z',
  members: [
    { userId: 1, name: 'A' },
    { userId: 2, name: 'B' },
  ],
};
function track(kind = 'video') {
  return { kind, enabled: true, contentHint: '', stop: jest.fn(), onended: null } as unknown as MediaStreamTrack;
}
function stream(tracks: MediaStreamTrack[]) {
  return {
    getTracks: () => tracks,
    getAudioTracks: () => tracks.filter(t => t.kind === 'audio'),
    getVideoTracks: () => tracks.filter(t => t.kind === 'video'),
  } as MediaStream;
}
const sender = () => ({
  replaceTrack: jest.fn(async () => {}),
  getParameters: () => ({ encodings: [{}] }),
  setParameters: jest.fn(async () => {}),
});
class Peer {
  static instances: Peer[] = [];
  signalingState = 'stable';
  connectionState = 'new';
  remoteDescription: unknown = null;
  localDescription: unknown = null;
  slots: Array<{ sender: ReturnType<typeof sender>; mid: string; direction: string }> = [];
  audio = sender();
  ontrack: Function = () => {};
  onconnectionstatechange: Function = () => {};
  onnegotiationneeded: Function = () => {};
  onicecandidate: Function = () => {};
  browserOfferAssociation = false;
  duringRemoteOffer: Function | null = null;
  getTransceivers = () => this.slots;
  addTrack = jest.fn(() => this.audio);
  addTransceiver = jest.fn((_kind: string, init: { direction: string }) => {
    const slot = { sender: sender(), mid: String(this.slots.length + 1), direction: init.direction };
    this.slots.push(slot);
    return slot;
  });
  createOffer = jest.fn(async () => ({ type: 'offer', sdp: 'v=0\r\n' }));
  createAnswer = jest.fn(async () => ({ type: 'answer', sdp: 'v=0\r\n' }));
  setLocalDescription = jest.fn(async (d: unknown) => {
    this.localDescription = d;
  });
  setRemoteDescription = jest.fn(async (d: unknown) => {
    this.remoteDescription = d;
    const description = d as { type: string; sdp: string };
    // WebRTC addTransceiver-created, unassociated slots are NOT reused for a remote offer.
    if (this.browserOfferAssociation && description.type === 'offer') {
      for (const section of description.sdp.split('\r\nm=').slice(1)) {
        if (!section.startsWith('video ')) continue;
        const mid = /a=mid:([^\r\n]+)/.exec(section)?.[1];
        if (mid && !this.slots.some(slot => slot.mid === mid))
          this.slots.push({ sender: sender(), mid, direction: 'recvonly' });
      }
      this.duringRemoteOffer?.();
    }
  });
  addIceCandidate = jest.fn();
  setConfiguration = jest.fn();
  getReceivers = () => [];
  close = jest.fn();
  constructor() {
    Peer.instances.push(this);
  }
}
class Transport {
  listeners = new Map<string, Function>();
  invoke = jest.fn(async (method: string, ...args: unknown[]): Promise<unknown> => {
    if (method === 'CallRegister') return { enabled: true, status: 'Available', reason: '', version: 1 };
    if (method === 'CallStart') return { ...call, state: 'Ringing', version: 1 };
    if (method === 'CallCredentials')
      return {
        iceServers: [
          { urls: ['turn:turn.cloudflare.com:3478?transport=udp'], username: 'synthetic', credential: '__synthetic__' },
        ],
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      };
    if (method === 'CallAction')
      return {
        ...call,
        state: args[1] === 'connected' ? 'Connected' : args[1] === 'accept' ? 'Connecting' : 'Ended',
        version: 4,
      };
    if (method === 'CallResume') return { ...call, state: 'Connected', version: 5 };
  });
  on(n: string, f: Function) {
    this.listeners.set(n, f);
  }
  off(n: string) {
    this.listeners.delete(n);
  }
  emit(n: string, v: unknown) {
    this.listeners.get(n)?.(v);
  }
}
type CameraAPI = VoiceCallManager & {
  toggleCamera(): Promise<void>;
  selectCamera(id: string): Promise<void>;
  selectMicrophone(id: string): Promise<void>;
  setVideoQuality(q: 'auto' | 'low'): Promise<void>;
};
let hub: Transport, manager: CameraAPI, mic: MediaStreamTrack, pc: Peer;
const flush = async () => {
  for (let i = 0; i < 40; i++) await Promise.resolve();
};
beforeEach(async () => {
  jest.useFakeTimers();
  Peer.instances = [];
  mic = track('audio');
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
  Object.defineProperty(global, 'crypto', {
    configurable: true,
    value: { randomUUID: () => '01234567-0123-0123-0123-012345678901' },
  });
  Object.defineProperty(global, 'RTCPeerConnection', { configurable: true, value: Peer });
  Object.defineProperty(global, 'MediaStream', {
    configurable: true,
    value: function (t: MediaStreamTrack[]) {
      return stream(t);
    },
  });
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: jest.fn(async () => stream([mic])),
      getDisplayMedia: jest.fn(async () => stream([track()])),
      enumerateDevices: jest.fn(async () => []),
    },
  });
  hub = new Transport();
  manager = new VoiceCallManager(
    hub as unknown as ConstructorParameters<typeof VoiceCallManager>[0],
    1,
    20,
    10,
  ) as CameraAPI;
  await manager.setOnline(true);
  await manager.start(7);
  hub.emit('CallState', call);
  await flush();
  pc = Peer.instances[0];
  pc.connectionState = 'connected';
  pc.onconnectionstatechange();
  await flush();
  hub.emit('CallSignal', { callId: call.id, sequence: 1, kind: 'camera', sharing: false, sdpMid: '2' });
  await flush();
});
afterEach(() => {
  manager.dispose();
  jest.useRealTimers();
});

test('camera uses a separate video-only sender and turning it off leaves screen/audio alive', async () => {
  expect(typeof manager.toggleCamera).toBe('function');
  const camera = track();
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockResolvedValue(stream([camera]));
  await manager.toggleCamera();
  await manager.toggleScreen();
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenLastCalledWith(
    expect.objectContaining({ audio: false, video: expect.objectContaining({ height: { ideal: 720 } }) }),
  );
  expect(pc.slots).toHaveLength(2);
  expect(pc.slots[1].sender.replaceTrack).toHaveBeenCalledWith(camera);
  const display = manager.getSnapshot().localScreen!.getVideoTracks()[0];
  await manager.toggleCamera();
  expect(camera.stop).toHaveBeenCalled();
  expect(display.stop).not.toHaveBeenCalled();
  expect(mic.stop).not.toHaveBeenCalled();
  expect(Peer.instances).toHaveLength(1);
});
test('a voice start never turns the camera on by itself', async () => {
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);
  expect(manager.getSnapshot().cameraEnabled).toBe(false);
});
test('a video start turns the camera on once the peer reports camera support', async () => {
  manager.dispose();
  Peer.instances = [];
  hub = new Transport();
  manager = new VoiceCallManager(
    hub as unknown as ConstructorParameters<typeof VoiceCallManager>[0],
    1,
    20,
    10,
  ) as CameraAPI;
  const camera = track();
  const gum = navigator.mediaDevices.getUserMedia as jest.Mock;
  gum.mockClear();
  gum.mockResolvedValueOnce(stream([mic])).mockResolvedValueOnce(stream([camera]));
  await manager.setOnline(true);
  await manager.start(7, { video: true });
  hub.emit('CallState', call);
  await flush();
  pc = Peer.instances[0];
  pc.connectionState = 'connected';
  pc.onconnectionstatechange();
  await flush();
  expect(gum).toHaveBeenCalledTimes(1);
  hub.emit('CallSignal', { callId: call.id, sequence: 1, kind: 'camera', sharing: false, sdpMid: '2' });
  await flush();
  expect(gum).toHaveBeenLastCalledWith(expect.objectContaining({ audio: false }));
  expect(pc.slots[1].sender.replaceTrack).toHaveBeenCalledWith(camera);
});
test('camera permission denial and missing device preserve voice and the peer', async () => {
  for (const name of ['NotAllowedError', 'NotFoundError']) {
    (navigator.mediaDevices.getUserMedia as jest.Mock).mockRejectedValue(new DOMException('synthetic', name));
    await manager.toggleCamera();
    expect(manager.getSnapshot().error).toBeTruthy();
    expect(mic.stop).not.toHaveBeenCalled();
    expect(pc.close).not.toHaveBeenCalled();
  }
});
test('camera switch releases the previous device; browser camera loss never terminates audio', async () => {
  const a = track(),
    b = track();
  (navigator.mediaDevices.getUserMedia as jest.Mock)
    .mockResolvedValueOnce(stream([a]))
    .mockResolvedValueOnce(stream([b]));
  await manager.toggleCamera();
  await manager.selectCamera('second-camera');
  expect(a.stop).toHaveBeenCalled();
  expect(b.stop).not.toHaveBeenCalled();
  b.onended?.(new Event('ended'));
  await flush();
  expect(mic.stop).not.toHaveBeenCalled();
  expect(pc.close).not.toHaveBeenCalled();
});
test('late camera grants after end/logout stop hardware and do not replace any sender', async () => {
  let resolve!: (s: MediaStream) => void;
  const late = track();
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockImplementation(
    () =>
      new Promise(r => {
        resolve = r;
      }),
  );
  const pending = manager.toggleCamera();
  await manager.end();
  resolve(stream([late]));
  await pending;
  expect(late.stop).toHaveBeenCalled();
  expect(pc.slots[1].sender.replaceTrack).not.toHaveBeenCalledWith(late);
});
test('microphone selection preserves mute and camera/screen; navigation does not create peers', async () => {
  const camera = track(),
    newMic = track('audio');
  (navigator.mediaDevices.getUserMedia as jest.Mock)
    .mockResolvedValueOnce(stream([camera]))
    .mockResolvedValueOnce(stream([newMic]));
  await manager.toggleCamera();
  manager.toggleMute();
  await manager.selectMicrophone('second-mic');
  expect(newMic.enabled).toBe(false);
  expect(mic.stop).toHaveBeenCalled();
  expect(camera.stop).not.toHaveBeenCalled();
  for (const route of [
    '/crm/dashboard-v2',
    '/crm/task-management',
    '/crm/support-tickets',
    '/calls/camera-call',
    '/crm/chat',
  ])
    window.history.pushState({}, '', route);
  expect(Peer.instances).toHaveLength(1);
  expect(pc.close).not.toHaveBeenCalled();
});
test('screen stop preserves camera and low quality applies only to camera; end releases all local resources', async () => {
  const camera = track();
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockResolvedValue(stream([camera]));
  await manager.toggleCamera();
  await manager.toggleScreen();
  await manager.setVideoQuality('low');
  expect(pc.slots[1].sender.setParameters).toHaveBeenCalledWith(
    expect.objectContaining({ encodings: [expect.objectContaining({ maxFramerate: 15, scaleResolutionDownBy: 2 })] }),
  );
  const display = manager.getSnapshot().localScreen!.getVideoTracks()[0];
  await manager.toggleScreen();
  expect(display.stop).toHaveBeenCalled();
  expect(camera.stop).not.toHaveBeenCalled();
  await manager.end();
  expect(camera.stop).toHaveBeenCalled();
  expect(mic.stop).toHaveBeenCalled();
  expect(pc.close).toHaveBeenCalled();
});

test('camera and screen toggles do not add senders or offer competing SDP and remote tracks stay distinct', async () => {
  const camera = track(),
    remoteCamera = track(),
    remoteScreen = track();
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockResolvedValue(stream([camera]));
  const beforeOffers = pc.createOffer.mock.calls.length;
  await Promise.all([manager.toggleCamera(), manager.toggleScreen()]);
  expect(pc.slots).toHaveLength(2);
  expect(pc.createOffer).toHaveBeenCalledTimes(beforeOffers);
  pc.ontrack({ track: remoteCamera, transceiver: pc.slots[1] });
  pc.ontrack({ track: remoteScreen, transceiver: pc.slots[0] });
  expect(manager.getSnapshot().remoteCamera?.getVideoTracks()).toEqual([remoteCamera]);
  expect(manager.getSnapshot().remoteVideo?.getVideoTracks()).toEqual([remoteScreen]);
});
test('callee camera capability/direction and simultaneous media changes never create an offer', async () => {
  manager.dispose();
  hub = new Transport();
  manager = new VoiceCallManager(
    hub as unknown as ConstructorParameters<typeof VoiceCallManager>[0],
    2,
    20,
    10,
  ) as CameraAPI;
  await manager.setOnline(true);
  hub.emit('CallState', { ...call, owned: false, state: 'Ringing', version: 1 });
  await manager.accept();
  await flush();
  pc = Peer.instances[1];
  pc.browserOfferAssociation = true;
  hub.emit('CallSignal', { callId: call.id, sequence: 1, kind: 'offer', sdp: offeredVideos });
  await flush();
  pc.connectionState = 'connected';
  pc.onconnectionstatechange();
  await flush();
  hub.emit('CallSignal', { callId: call.id, sequence: 2, kind: 'camera', sharing: false, sdpMid: 'camera-mid' });
  await flush();
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockResolvedValue(stream([track()]));
  pc.onnegotiationneeded();
  await Promise.all([manager.toggleCamera(), manager.toggleScreen()]);
  await flush();
  expect(pc.createOffer).not.toHaveBeenCalled();
  expect(pc.slots).toHaveLength(2);
});
test('quota disablement stops all tracks and prevents camera capture', async () => {
  hub.emit('CallAvailability', { enabled: false, status: 'Blocked', reason: 'quota_exceeded', version: 2 });
  const count = (navigator.mediaDevices.getUserMedia as jest.Mock).mock.calls.length;
  await manager.toggleCamera();
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(count);
  expect(manager.getSnapshot().call).toBeNull();
  expect(mic.stop).toHaveBeenCalled();
});

test('camera stays inactive with an older peer and needs an explicit user action after capability', async () => {
  manager.dispose();
  hub = new Transport();
  manager = new VoiceCallManager(
    hub as unknown as ConstructorParameters<typeof VoiceCallManager>[0],
    1,
    20,
    10,
  ) as CameraAPI;
  await manager.setOnline(true);
  await manager.start(7);
  hub.emit('CallState', call);
  await flush();
  pc = Peer.instances[1];
  pc.connectionState = 'connected';
  pc.onconnectionstatechange();
  await flush();
  expect(pc.slots[1].direction).toBe('inactive');
  const captures = (navigator.mediaDevices.getUserMedia as jest.Mock).mock.calls.length;
  await manager.toggleCamera();
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(captures);
  hub.emit('CallSignal', { callId: call.id, sequence: 1, kind: 'camera', sharing: false, sdpMid: '2' });
  await flush();
  expect(pc.slots[1].direction).toBe('sendrecv');
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(captures);
});
test('canceling a pending camera permission stops the eventual track without ending voice', async () => {
  let resolve!: (s: MediaStream) => void;
  const late = track();
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockImplementation(
    () =>
      new Promise(r => {
        resolve = r;
      }),
  );
  const pending = manager.toggleCamera();
  await manager.toggleCamera();
  resolve(stream([late]));
  await pending;
  expect(late.stop).toHaveBeenCalled();
  expect(mic.stop).not.toHaveBeenCalled();
  expect(manager.getSnapshot().cameraEnabled).toBe(false);
});
test('mute during microphone replacement cannot leak an unmuted new track', async () => {
  const replacement = track('audio');
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockResolvedValue(stream([replacement]));
  let finish!: () => void;
  pc.audio.replaceTrack.mockImplementation(
    () =>
      new Promise<void>(r => {
        finish = r;
      }),
  );
  const pending = manager.selectMicrophone('next');
  await flush();
  expect(replacement.enabled).toBe(false);
  manager.toggleMute();
  finish();
  await pending;
  expect(replacement.enabled).toBe(false);
  expect(manager.getSnapshot().muted).toBe(true);
});
test('signaling reconnect reconciles media metadata without replacing the peer or stopping captures', async () => {
  const camera = track();
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockResolvedValue(stream([camera]));
  await manager.toggleCamera();
  await manager.toggleScreen();
  const localCamera = manager.getSnapshot().localCamera;
  const localScreen = manager.getSnapshot().localScreen;
  await manager.setOnline(false);
  await manager.setOnline(true);
  await flush();
  expect(manager.getSnapshot().localCamera).toBe(localCamera);
  expect(manager.getSnapshot().localScreen).toBe(localScreen);
  expect(camera.stop).not.toHaveBeenCalled();
  expect(pc.close).not.toHaveBeenCalled();
  expect(Peer.instances).toHaveLength(1);
  expect(hub.invoke).toHaveBeenCalledWith('CallSignal', expect.objectContaining({ kind: 'camera', sharing: true }));
});

const offeredVideos =
  'v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\na=mid:audio-mid\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\na=mid:screen-mid\r\na=sendrecv\r\nm=video 9 UDP/TLS/RTP/SAVPF 96\r\na=mid:camera-mid\r\na=inactive\r\n';
async function answerBrowserOffer(sdp = offeredVideos, duringOffer?: () => void) {
  manager.dispose();
  mic = track('audio');
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockResolvedValue(stream([mic]));
  hub = new Transport();
  manager = new VoiceCallManager(
    hub as unknown as ConstructorParameters<typeof VoiceCallManager>[0],
    2,
    20,
    10,
  ) as CameraAPI;
  await manager.setOnline(true);
  hub.emit('CallState', { ...call, owned: false, state: 'Ringing', version: 1 });
  await manager.accept();
  await flush();
  pc = Peer.instances[1];
  pc.browserOfferAssociation = true;
  pc.duringRemoteOffer = duringOffer ?? null;
  // Prior to an offer local addTransceiver slots have no MID in real browsers.
  pc.slots.forEach(slot => {
    (slot as unknown as { mid: null }).mid = null;
  });
  hub.emit('CallSignal', { callId: call.id, sequence: 1, kind: 'offer', sdp });
  await flush();
  pc.connectionState = 'connected';
  pc.onconnectionstatechange();
  await flush();
  hub.emit('CallSignal', { callId: call.id, sequence: 2, kind: 'camera', sharing: true, sdpMid: 'camera-mid' });
  await flush();
}
test('answerer adopts offered video transceivers instead of sending camera on an unassociated slot', async () => {
  await answerBrowserOffer();
  const camera = track();
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockResolvedValue(stream([camera]));
  await manager.toggleCamera();
  expect(pc.slots).toHaveLength(2);
  expect(pc.slots.find(s => s.mid === 'camera-mid')!.sender.replaceTrack).toHaveBeenCalledWith(camera);
  expect(pc.slots.find(s => s.mid === 'camera-mid')!.direction).toBe('sendrecv');
  expect(pc.createOffer).not.toHaveBeenCalled();
  expect(mic.stop).not.toHaveBeenCalled();
});
test('answerer routes the negotiated camera receiver to remoteCamera rather than the screen stage', async () => {
  await answerBrowserOffer();
  const remoteCamera = track();
  pc.ontrack({ track: remoteCamera, transceiver: pc.slots.find(s => s.mid === 'camera-mid') });
  expect(manager.getSnapshot().remoteCameraEnabled).toBe(true);
  expect(manager.getSnapshot().remoteCamera?.getVideoTracks()).toEqual([remoteCamera]);
  expect(manager.getSnapshot().remoteVideo).toBeNull();
  expect(hub.invoke).toHaveBeenCalledWith(
    'CallSignal',
    expect.objectContaining({ kind: 'camera', sdpMid: 'camera-mid' }),
  );
});
test('answerer binds a camera track event dispatched inside setRemoteDescription', async () => {
  const remoteCamera = track();
  await answerBrowserOffer(offeredVideos, () =>
    pc.ontrack({ track: remoteCamera, transceiver: pc.slots.find(s => s.mid === 'camera-mid') }),
  );
  expect(manager.getSnapshot().remoteCamera?.getVideoTracks()).toEqual([remoteCamera]);
  expect(manager.getSnapshot().remoteVideo).toBeNull();
});
test('answerer camera and screen both use negotiated senders and can stop independently', async () => {
  await answerBrowserOffer();
  const camera = track();
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockResolvedValue(stream([camera]));
  await manager.toggleCamera();
  await manager.toggleScreen();
  const display = manager.getSnapshot().localScreen!.getVideoTracks()[0];
  expect(pc.slots.find(s => s.mid === 'screen-mid')!.sender.replaceTrack).toHaveBeenCalledWith(display);
  await manager.toggleCamera();
  expect(camera.stop).toHaveBeenCalled();
  expect(display.stop).not.toHaveBeenCalled();
  expect(mic.stop).not.toHaveBeenCalled();
});
test('legacy one-video offer preserves screen sharing without advertising camera support', async () => {
  await answerBrowserOffer(offeredVideos.slice(0, offeredVideos.lastIndexOf('m=video')));
  expect(pc.slots).toHaveLength(1);
  expect(manager.getSnapshot().cameraSupported).toBe(false);
  const captures = (navigator.mediaDevices.getUserMedia as jest.Mock).mock.calls.length;
  await manager.toggleCamera();
  expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(captures);
  await manager.toggleScreen();
  expect(manager.getSnapshot().sharing).toBe(true);
  expect(mic.stop).not.toHaveBeenCalled();
  expect(
    hub.invoke.mock.calls.filter(
      ([method, payload]) => method === 'CallSignal' && (payload as { kind: string })?.kind === 'camera',
    ),
  ).toHaveLength(0);
});
test('answerer opens the camera when the caller offers it before its camera signal arrives', async () => {
  manager.dispose();
  mic = track('audio');
  (navigator.mediaDevices.getUserMedia as jest.Mock).mockResolvedValue(stream([mic]));
  hub = new Transport();
  manager = new VoiceCallManager(
    hub as unknown as ConstructorParameters<typeof VoiceCallManager>[0],
    2,
    20,
    10,
  ) as CameraAPI;
  await manager.setOnline(true);
  hub.emit('CallState', { ...call, owned: false, state: 'Ringing', version: 1 });
  await manager.accept();
  await flush();
  pc = Peer.instances[1];
  pc.browserOfferAssociation = true;
  pc.slots.forEach(slot => {
    (slot as unknown as { mid: null }).mid = null;
  });
  hub.emit('CallSignal', { callId: call.id, sequence: 1, kind: 'offer', sdp: offeredVideos });
  await flush();
  const camera = pc.slots.find(s => s.mid === 'camera-mid')!;
  expect(camera.direction).toBe('inactive');
  // The caller saw this side's camera signal first and re-offered with the camera open.
  hub.emit('CallSignal', {
    callId: call.id,
    sequence: 2,
    kind: 'offer',
    sdp: offeredVideos.replace('a=mid:camera-mid\r\na=inactive', 'a=mid:camera-mid\r\na=sendrecv'),
  });
  await flush();
  expect(camera.direction).toBe('sendrecv');
  expect(pc.createOffer).not.toHaveBeenCalled();
});
