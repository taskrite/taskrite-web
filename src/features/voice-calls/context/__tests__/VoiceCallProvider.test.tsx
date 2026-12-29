import React from 'react';
import { render, act, fireEvent, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useNavigate, useLocation } from 'react-router-dom';
import { VoiceCallProvider } from '../VoiceCallProvider';
import { useGroupVoiceCall, useVoiceCall } from '../voiceCallContexts';
import * as accessToken from '@/lib/auth/accessToken';
import { SESSION_SCOPE_RESET_EVENT } from '@/lib/auth/sessionScope';
import { VoiceCallManager } from '../../utils/webrtc/VoiceCallManager';

let mockConnection: any = null;
let mockIsConnected = false;
let mockAccountId = 20;
jest.mock('@/context/ChatHubContext', () => ({
  useChatHub: () => ({ connection: mockConnection, isConnected: mockIsConnected }),
}));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 1 } }) }));
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({ currentAccountId: mockAccountId, currentProductId: 10 }),
}));
jest.mock('../../components/CallUI', () => ({ CallOverlay: () => null }));
jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
test('connection readiness preserves the application tree; tenant reset disposes ownership', async () => {
  let mounts = 0;
  const dispose = jest.spyOn(VoiceCallManager.prototype, 'dispose');
  const child = <Child />;
  function Child() {
    React.useEffect(() => {
      mounts++;
    }, []);
    return <div>Workspace</div>;
  }
  const rendered = render(<VoiceCallProvider>{child}</VoiceCallProvider>);
  mockConnection = { on: jest.fn(), off: jest.fn(), invoke: jest.fn(async () => true) };
  mockIsConnected = true;
  await act(async () => {
    rendered.rerender(<VoiceCallProvider>{child}</VoiceCallProvider>);
  });
  expect(mounts).toBe(1);
  act(() => {
    window.dispatchEvent(new Event(SESSION_SCOPE_RESET_EVENT));
  });
  expect(dispose).toHaveBeenCalled();
  mockAccountId = 21;
  await act(async () => {
    rendered.rerender(<VoiceCallProvider>{child}</VoiceCallProvider>);
  });
  expect(mounts).toBe(1);
  rendered.unmount();
  expect(mockConnection.off).toHaveBeenCalled();
  dispose.mockRestore();
});

test('real React route transitions retain one peer, camera/screen streams and call clock until application cleanup', async () => {
  mockAccountId = 20;
  mockIsConnected = true;
  const events = new Map<string, Function>();
  const view = {
    id: 'route-call',
    groupId: 7,
    accountId: 20,
    productId: 10,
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
  mockConnection = {
    on: (name: string, handler: Function) => events.set(name, handler),
    off: (name: string) => events.delete(name),
    invoke: jest.fn(async (name: string) => {
      if (name === 'CallRegister') return { enabled: true, status: 'Available', reason: '', version: 1 };
      if (name === 'CallStart') return { ...view, state: 'Ringing', version: 1 };
      if (name === 'CallCredentials')
        return {
          iceServers: [{ urls: 'turn:turn.cloudflare.com:3478', username: 'synthetic', credential: '__synthetic__' }],
          expiresAt: new Date(Date.now() + 3600000).toISOString(),
        };
      if (name === 'CallAction') return { ...view, state: 'Connected', version: 3 };
    }),
  };
  const mic = { kind: 'audio', enabled: true, stop: jest.fn(), onended: null },
    camera = { kind: 'video', enabled: true, stop: jest.fn(), onended: null },
    display = { kind: 'video', enabled: true, stop: jest.fn(), onended: null };
  const media = (tracks: unknown[]) => ({
    getTracks: () => tracks,
    getAudioTracks: () => tracks.filter(t => (t as { kind: string }).kind === 'audio'),
    getVideoTracks: () => tracks.filter(t => (t as { kind: string }).kind === 'video'),
  });
  const cameraStream = media([camera]),
    screenStream = media([display]);
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
  Object.defineProperty(global, 'crypto', {
    configurable: true,
    value: { randomUUID: () => '01234567-0123-0123-0123-012345678901' },
  });
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: jest.fn(async (c: MediaStreamConstraints) => (c.audio === false ? cameraStream : media([mic]))),
      getDisplayMedia: jest.fn(async () => screenStream),
      enumerateDevices: jest.fn(async () => []),
    },
  });
  const sender = () => ({
    replaceTrack: jest.fn(async () => {}),
    getParameters: () => ({ encodings: [{}] }),
    setParameters: jest.fn(async () => {}),
  });
  let slot = 0;
  const peer = {
    connectionState: 'new',
    signalingState: 'stable',
    onconnectionstatechange: null as (() => void) | null,
    ontrack: null,
    onicecandidate: null,
    onnegotiationneeded: null,
    addTrack: jest.fn(() => sender()),
    addTransceiver: jest.fn((_kind: string, init: { direction: string }) => ({
      sender: sender(),
      mid: String(++slot),
      direction: init.direction,
    })),
    getReceivers: () => [],
    close: jest.fn(),
  };
  const Peer = jest.fn(() => peer);
  Object.defineProperty(global, 'RTCPeerConnection', { configurable: true, value: Peer });
  let current: ReturnType<typeof useVoiceCall>;
  function Page() {
    current = useVoiceCall();
    const navigate = useNavigate();
    const location = useLocation();
    return (
      <>
        <output data-testid="call-route">{location.pathname}</output>
        {['/crm/dashboard-v2', '/crm/task-management', '/crm/support-tickets', '/calls/route-call', '/crm/chat'].map(
          path => (
            <button key={path} onClick={() => navigate(path)}>
              {path}
            </button>
          ),
        )}
      </>
    );
  }
  const tree = render(
    <MemoryRouter initialEntries={['/crm/chat']}>
      <VoiceCallProvider>
        <Routes>
          <Route path="*" element={<Page />} />
        </Routes>
      </VoiceCallProvider>
    </MemoryRouter>,
  );
  await act(async () => {});
  const manager = current!.manager!;
  await act(async () => {
    await manager.start(7);
    events.get('CallState')?.(view);
  });
  await act(async () => {
    peer.connectionState = 'connected';
    peer.onconnectionstatechange?.();
    events.get('CallSignal')?.({ callId: view.id, kind: 'camera', sharing: false, sdpMid: '2', sequence: 1 });
  });
  await act(async () => {
    await manager.toggleCamera();
    await manager.toggleScreen();
  });
  const connectedAt = current!.state!.call!.connectedAt;
  for (const path of [
    '/crm/dashboard-v2',
    '/crm/task-management',
    '/crm/support-tickets',
    '/calls/route-call',
    '/crm/chat',
  ]) {
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: path }));
    });
    expect(current!.manager).toBe(manager);
    expect(current!.state!.localCamera).toBe(cameraStream);
    expect(current!.state!.localScreen).toBe(screenStream);
    expect(current!.state!.call!.connectedAt).toBe(connectedAt);
  }
  expect(Peer).toHaveBeenCalledTimes(1);
  expect(camera.stop).not.toHaveBeenCalled();
  expect(display.stop).not.toHaveBeenCalled();
  tree.unmount();
  expect(camera.stop).toHaveBeenCalled();
  expect(display.stop).toHaveBeenCalled();
  expect(mic.stop).toHaveBeenCalled();
  expect(peer.close).toHaveBeenCalled();
});

test('F5/pagehide releases the group membership over authenticated keepalive before tearing down local captures', async () => {
  mockAccountId = 20;
  mockIsConnected = true;
  const token = jest.spyOn(accessToken, 'getAccessToken').mockReturnValue('synthetic-token');
  const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true } as Response);
  const view = {
    id: 'refresh-room',
    groupId: 7,
    accountId: 20,
    productId: 10,
    callerId: 1,
    owned: true,
    isGroup: true,
    state: 'Connected',
    version: 1,
    createdAt: '',
    connectedAt: '',
    members: [{ userId: 1, name: 'Member' }],
    participants: [{ userId: 1, joinId: 'old-join' }],
  };
  mockConnection = {
    connectionId: 'old-connection',
    on: jest.fn(),
    off: jest.fn(),
    invoke: jest.fn(async (name: string) => {
      if (name === 'CallRegister') return { enabled: true, status: 'Available', reason: '', version: 1 };
      if (name === 'CallGroupJoin') return view;
      if (name === 'CallCredentials')
        return {
          iceServers: [{ urls: 'turn:turn.cloudflare.com:3478', username: 'synthetic', credential: 'ephemeral' }],
          expiresAt: new Date(Date.now() + 3600000).toISOString(),
        };
      if (name === 'CallAction') return { ...view, owned: false, state: 'Ended', version: 2, participants: [] };
    }),
  };
  const mic = { kind: 'audio', enabled: true, stop: jest.fn(), onended: null };
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
  Object.defineProperty(global, 'crypto', {
    configurable: true,
    value: { randomUUID: () => '01234567-0123-0123-0123-012345678901' },
  });
  Object.defineProperty(global, 'RTCPeerConnection', { configurable: true, value: jest.fn() });
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: jest.fn(async () => ({
        getTracks: () => [mic],
        getAudioTracks: () => [mic],
        getVideoTracks: () => [],
      })),
    },
  });
  let current: ReturnType<typeof useGroupVoiceCall>;
  function Child() {
    current = useGroupVoiceCall();
    return null;
  }
  const tree = render(
    <VoiceCallProvider>
      <Child />
    </VoiceCallProvider>,
  );
  await act(async () => {});
  await act(async () => {
    await current!.manager!.join(7);
  });
  expect(current!.state!.call?.id).toBe('refresh-room');
  await act(async () => {
    window.dispatchEvent(new Event('pagehide'));
  });
  expect(mic.stop).toHaveBeenCalled();
  expect(current!.state!.call).toBeNull();
  expect(fetchMock).toHaveBeenCalledWith(
    expect.stringMatching(/\/api\/calls\/refresh-room\/leave$/),
    expect.objectContaining({
      keepalive: true,
      body: JSON.stringify({ connectionId: 'old-connection', joinId: 'old-join' }),
    }),
  );
  tree.unmount();
  token.mockRestore();
  fetchMock.mockRestore();
});
