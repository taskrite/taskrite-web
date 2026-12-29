import React from 'react';
import { fireEvent, render, screen, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { CallOverlay, VoiceCallButton, CallPanel, CallPage } from '../CallUI';
import { useVoiceCall, useGroupVoiceCall } from '../../context/voiceCallContexts';
import type { CallSnapshot, CallView } from '../../types';
import { CallMedia } from '../CallMedia';

jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});

jest.mock('../../context/voiceCallContexts', () => ({ useVoiceCall: jest.fn(), useGroupVoiceCall: jest.fn() }));
jest.mock('../../hooks/groupCallHooks', () => ({
  useCallConversationName: () => '',
  useSpeakingParticipants: () => new Set<number>(),
  useInputLevel: () => 0,
}));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'dark' }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'tr' }) }));
const view: CallView = {
  id: 'call',
  groupId: 7,
  accountId: 20,
  productId: 10,
  callerId: 2,
  members: [
    { userId: 1, name: 'Alice' },
    { userId: 2, name: 'Bob' },
  ],
  state: 'Ringing',
  owned: false,
  version: 1,
  createdAt: new Date().toISOString(),
  connectedAt: null,
};
const manager = {
  userId: 1,
  start: jest.fn(),
  accept: jest.fn(),
  end: jest.fn(),
  toggleMute: jest.fn(),
  toggleScreen: jest.fn(),
  toggleCamera: jest.fn(),
  refreshDevices: jest.fn(),
  selectCamera: jest.fn(),
  selectMicrophone: jest.fn(),
  setVideoQuality: jest.fn(),
  dismiss: jest.fn(),
  dismissError: jest.fn(),
};
const snapshot = (patch: Partial<CallSnapshot> = {}): CallSnapshot => ({
  enabled: true,
  online: true,
  busy: false,
  call: view,
  availability: null,
  muted: false,
  sharing: false,
  remoteSharing: false,
  screenStopped: false,
  connection: 'idle',
  remoteAudio: null,
  remoteVideo: null,
  localScreen: null,
  error: null,
  cameraEnabled: false,
  cameraSupported: true,
  remoteCameraEnabled: false,
  cameraBusy: false,
  microphoneBusy: false,
  localCamera: null,
  remoteCamera: null,
  devices: [],
  cameraDeviceId: '',
  microphoneDeviceId: '',
  videoQuality: 'auto',
  ...patch,
});
function setup(state = snapshot(), route = '/crm/calendar') {
  (useVoiceCall as jest.Mock).mockReturnValue({ manager, state });
  return render(
    <MemoryRouter initialEntries={[route]}>
      <CallOverlay />
    </MemoryRouter>,
  );
}
beforeEach(() => {
  jest.clearAllMocks();
  (useGroupVoiceCall as jest.Mock).mockReturnValue({ manager: null, state: null });
  jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
});
afterEach(() => jest.restoreAllMocks());

test('full call can switch between both active screens without stopping either stream', () => {
  const localTrack = { stop: jest.fn() },
    remoteTrack = { stop: jest.fn() };
  const local = { getTracks: () => [localTrack] } as unknown as MediaStream,
    remote = { getTracks: () => [remoteTrack] } as unknown as MediaStream;
  const state = snapshot({
    call: { ...view, owned: true, state: 'Connected' },
    connection: 'connected',
    sharing: true,
    remoteSharing: true,
    localScreen: local,
    remoteVideo: remote,
  });
  (useVoiceCall as jest.Mock).mockReturnValue({ manager, state });
  render(
    <MemoryRouter initialEntries={['/calls/call']}>
      <Routes>
        <Route path="/calls/:callId" element={<CallPage />} />
      </Routes>
    </MemoryRouter>,
  );
  const sharedVideo = screen.getByLabelText('Paylaşılan ekran') as HTMLVideoElement;
  expect(sharedVideo.srcObject).toBe(remote);
  fireEvent.click(screen.getByRole('button', { name: 'Ekranınız' }));
  expect((screen.getByLabelText('Ekranınız paylaşılıyor') as HTMLVideoElement).srcObject).toBe(local);
  expect(screen.getByLabelText('Ekranınız paylaşılıyor')).toBe(sharedVideo);
  fireEvent.click(screen.getByRole('button', { name: 'Bob · Ekran' }));
  expect((screen.getByLabelText('Paylaşılan ekran') as HTMLVideoElement).srcObject).toBe(remote);
  expect(localTrack.stop).not.toHaveBeenCalled();
  expect(remoteTrack.stop).not.toHaveBeenCalled();
  expect(manager.toggleScreen).not.toHaveBeenCalled();
});
test('floating call can also switch the active screen preview without media actions', () => {
  const local = {} as MediaStream,
    remote = {} as MediaStream;
  setup(
    snapshot({
      call: { ...view, owned: true, state: 'Connected' },
      connection: 'connected',
      sharing: true,
      remoteSharing: true,
      localScreen: local,
      remoteVideo: remote,
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Ekranınız' }));
  expect((screen.getByLabelText('Ekranınız paylaşılıyor') as HTMLVideoElement).srcObject).toBe(local);
  expect(manager.toggleScreen).not.toHaveBeenCalled();
  expect(manager.end).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Bob · Ekran' })).toHaveAttribute('aria-pressed', 'false');
});

test('ending the selected share falls back to the remaining screen and a returning share does not steal selection', () => {
  const local = {} as MediaStream,
    remote = {} as MediaStream;
  let state = snapshot({
    call: { ...view, owned: true, state: 'Connected' },
    connection: 'connected',
    sharing: true,
    remoteSharing: true,
    localScreen: local,
    remoteVideo: remote,
  });
  (useVoiceCall as jest.Mock).mockImplementation(() => ({ manager, state }));
  const tree = () => (
    <MemoryRouter initialEntries={['/calls/call']}>
      <Routes>
        <Route path="/calls/:callId" element={<CallPage />} />
      </Routes>
    </MemoryRouter>
  );
  const viewRender = render(tree());
  // Remote is selected initially; it stops while our own share remains active.
  state = { ...state, remoteSharing: false, remoteVideo: null };
  viewRender.rerender(tree());
  expect((screen.getByLabelText('Ekranınız paylaşılıyor') as HTMLVideoElement).srcObject).toBe(local);
  expect(screen.queryByRole('navigation', { name: 'Ekran paylaşımları' })).toBeNull();
  state = { ...state, remoteSharing: true, remoteVideo: remote };
  viewRender.rerender(tree());
  expect(screen.getByRole('button', { name: 'Ekranınız' })).toHaveAttribute('aria-pressed', 'true');
  expect((screen.getByLabelText('Ekranınız paylaşılıyor') as HTMLVideoElement).srcObject).toBe(local);
  // Switching views never stops the other user's share. When our selected share ends,
  // the surviving remote screen is displayed automatically.
  state = { ...state, sharing: false, localScreen: null };
  viewRender.rerender(tree());
  expect((screen.getByLabelText('Paylaşılan ekran') as HTMLVideoElement).srcObject).toBe(remote);
  state = { ...state, remoteSharing: false, remoteVideo: null };
  viewRender.rerender(tree());
  expect(screen.getByText('Sesli görüşme')).toBeInTheDocument();
  expect(manager.toggleScreen).not.toHaveBeenCalled();
});

test('both screen choices preserve independent camera previews and local screens are not mirrored', () => {
  const local = {} as MediaStream,
    remote = {} as MediaStream,
    localCamera = {} as MediaStream,
    remoteCamera = {} as MediaStream;
  const state = snapshot({
    call: { ...view, owned: true, state: 'Connected' },
    connection: 'connected',
    sharing: true,
    remoteSharing: true,
    localScreen: local,
    remoteVideo: remote,
    cameraEnabled: true,
    remoteCameraEnabled: true,
    localCamera,
    remoteCamera,
  });
  (useVoiceCall as jest.Mock).mockReturnValue({ manager, state });
  render(
    <MemoryRouter initialEntries={['/calls/call']}>
      <Routes>
        <Route path="/calls/:callId" element={<CallPage />} />
      </Routes>
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Ekranınız' }));
  expect((screen.getByLabelText('Kamera önizlemeniz') as HTMLVideoElement).srcObject).toBe(localCamera);
  expect((screen.getByLabelText('Katılımcı kamerası') as HTMLVideoElement).srcObject).toBe(remoteCamera);
  expect(screen.getByLabelText('Ekranınız paylaşılıyor').parentElement).not.toHaveClass('is-local');
  expect(manager.toggleCamera).not.toHaveBeenCalled();
  expect(manager.toggleScreen).not.toHaveBeenCalled();
});

test('incoming call is a nonmodal notification that preserves page focus and explicit call actions', () => {
  const input = document.createElement('input');
  document.body.appendChild(input);
  input.focus();
  setup();
  expect(screen.getByRole('region', { name: 'Gelen sesli arama' })).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Bob');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.querySelector('.tr-call-backdrop')).toBeNull();
  expect(document.querySelector('.tr-call-incoming-notification')).toBeInTheDocument();
  expect(input).toHaveFocus();
  expect(input).not.toHaveAttribute('inert');
  expect(input).not.toHaveAttribute('aria-hidden', 'true');
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(manager.end).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Kabul et' }));
  expect(manager.accept).toHaveBeenCalledTimes(1);
  expect(manager.toggleCamera).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Reddet' }));
  expect(manager.end).toHaveBeenCalledTimes(1);
  input.remove();
});
const previewStream = () =>
  ({
    getTracks: () => [{ stop: jest.fn() }],
    getAudioTracks: () => [],
    getVideoTracks: () => [],
  }) as unknown as MediaStream;
function mockMediaDevices() {
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: jest.fn(async () => previewStream()), enumerateDevices: jest.fn(async () => []) },
  });
}
test('group conversation has a group call action; direct chat checks devices in a lobby before calling', async () => {
  mockMediaDevices();
  (useVoiceCall as jest.Mock).mockReturnValue({ manager, state: snapshot({ call: null }) });
  const { rerender } = render(<VoiceCallButton groupId={7} isGroup />);
  expect(screen.getByRole('button', { name: 'Grup görüşmesi başlat' })).toBeDisabled();
  rerender(<VoiceCallButton groupId={7} isGroup={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Sesli arama başlat' }));
  expect(manager.start).not.toHaveBeenCalled();
  const dialog = screen.getByRole('dialog', { name: 'Birebir görüşme' });
  expect(dialog).toHaveTextContent('Sesli arama');
  expect(dialog).toHaveTextContent('Kamera kapalı · arama sesli başlar');
  await act(async () => {});
  fireEvent.click(screen.getByRole('button', { name: 'Mikrofonu kapat' }));
  fireEvent.click(screen.getByRole('button', { name: 'Ara' }));
  expect(manager.start).toHaveBeenCalledWith(7, {
    video: false,
    microphoneDeviceId: '',
    cameraDeviceId: '',
    muted: true,
  });
  expect(screen.queryByRole('dialog')).toBeNull();
});
test('direct call button offers a video call from its menu; incoming calls can be answered with video', async () => {
  mockMediaDevices();
  (useVoiceCall as jest.Mock).mockReturnValue({ manager, state: snapshot({ call: null }) });
  const { unmount } = render(<VoiceCallButton groupId={7} isGroup={false} />);
  fireEvent.click(screen.getByRole('button', { name: 'Arama seçenekleri' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Görüntülü arama' }));
  expect(screen.queryByRole('menu')).toBeNull();
  await act(async () => {});
  expect(screen.getByLabelText('Kamera önizlemeniz')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ara' }));
  expect(manager.start).toHaveBeenCalledWith(7, expect.objectContaining({ video: true, muted: false }));
  unmount();
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Görüntülü' }));
  expect(manager.accept).toHaveBeenCalledWith({ video: true });
});
test('call page header shows the connection quality with the measured round trip', () => {
  const state = snapshot({
    call: { ...view, owned: true, state: 'Connected' },
    connection: 'connected',
    roundTripMs: 48,
  });
  (useVoiceCall as jest.Mock).mockReturnValue({ manager, state });
  const { rerender } = render(
    <MemoryRouter initialEntries={['/calls/call']}>
      <Routes>
        <Route path="/calls/:callId" element={<CallPage />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByText('Bağlantı iyi')).toBeInTheDocument();
  expect(screen.getByText(/48 ms/)).toBeInTheDocument();
  expect(screen.getByRole('toolbar', { name: 'Görüşme kontrolleri' })).toBeInTheDocument();
  expect(screen.queryByText('Ses açık')).toBeNull();
  (useVoiceCall as jest.Mock).mockReturnValue({ manager, state: { ...state, roundTripMs: 420 } });
  rerender(
    <MemoryRouter initialEntries={['/calls/call']}>
      <Routes>
        <Route path="/calls/:callId" element={<CallPage />} />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByText('Bağlantı zayıf')).toBeInTheDocument();
});
test('active call floats on another page with mute, end and return controls', () => {
  setup(snapshot({ call: { ...view, owned: true, state: 'Connected' }, connection: 'connected' }));
  fireEvent.click(screen.getByRole('button', { name: 'Mikrofonu kapat' }));
  expect(manager.toggleMute).toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Aramayı bitir' }));
  expect(manager.end).toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Sohbete dön' })).toBeInTheDocument();
});
test('chat panel renders only matching ownership and never takes over the conversation with video', () => {
  (useVoiceCall as jest.Mock).mockReturnValue({
    manager,
    state: snapshot({
      call: { ...view, owned: true, state: 'Connected' },
      remoteSharing: true,
      connection: 'connected',
    }),
  });
  const { rerender } = render(
    <MemoryRouter>
      <CallPanel groupId={999} />
    </MemoryRouter>,
  );
  expect(screen.queryByRole('region')).toBeNull();
  rerender(
    <MemoryRouter>
      <CallPanel groupId={7} />
    </MemoryRouter>,
  );
  expect(screen.getByText('Ekran paylaşımı aktif')).toBeInTheDocument();
  expect(document.querySelector('video')).toBeNull();
  expect(screen.getByRole('button', { name: 'Görüşmeyi aç' })).toBeInTheDocument();
});
test('blocked audio offers a user gesture playback action', async () => {
  (HTMLMediaElement.prototype.play as jest.Mock).mockRejectedValueOnce(new DOMException('', 'NotAllowedError'));
  await act(async () => {
    setup(snapshot({ call: null, remoteAudio: {} as MediaStream }));
  });
  fireEvent.click(screen.getByRole('button', { name: 'Görüşme sesini aç' }));
  await act(async () => {});
  expect(screen.queryByRole('button', { name: 'Görüşme sesini aç' })).toBeNull();
});
test('dedicated stage reports waiting/recovery without claiming video frames arrived', () => {
  const state = snapshot({
    call: { ...view, owned: true, state: 'Connected' },
    remoteSharing: true,
    connection: 'recovering',
  });
  (useVoiceCall as jest.Mock).mockReturnValue({ manager, state });
  const tree = () => (
    <MemoryRouter initialEntries={['/calls/call']}>
      <Routes>
        <Route path="/calls/:callId" element={<CallPage />} />
      </Routes>
    </MemoryRouter>
  );
  const viewRender = render(tree());
  expect(screen.getByText('Bağlantı yeniden kuruluyor…')).toBeInTheDocument();
  expect(screen.getByText('Bob')).toBeInTheDocument();
  (useVoiceCall as jest.Mock).mockReturnValue({ manager, state: { ...state, connection: 'connected' } });
  viewRender.rerender(tree());
  expect(screen.getByLabelText('Paylaşılan ekran')).toBeInTheDocument();
  expect(document.querySelector('video')?.srcObject).toBeNull();
});

test('camera preview view unmount detaches srcObject without stopping manager-owned tracks', () => {
  const track = { stop: jest.fn() };
  const stream = { getTracks: () => [track] } as unknown as MediaStream;
  const { unmount } = render(<CallMedia stream={stream} label="Camera" local />);
  const video = screen.getByLabelText('Camera') as HTMLVideoElement;
  expect(video.srcObject).toBe(stream);
  unmount();
  expect(video.srcObject).toBeNull();
  expect(track.stop).not.toHaveBeenCalled();
});

test('a guessed call route cannot join or allocate credentials and does not render another active call', () => {
  (useVoiceCall as jest.Mock).mockReturnValue({
    manager,
    state: snapshot({ call: { ...view, owned: true, state: 'Connected' } }),
  });
  render(
    <MemoryRouter initialEntries={['/calls/foreign-call']}>
      <Routes>
        <Route path="/calls/:callId" element={<CallPage />} />
        <Route path="/crm/chat" element={<div>Chat destination</div>} />
      </Routes>
    </MemoryRouter>,
  );
  expect(screen.getByText('Chat destination')).toBeInTheDocument();
  expect(document.querySelector('video')).toBeNull();
  expect(manager.start).not.toHaveBeenCalled();
  expect(manager.accept).not.toHaveBeenCalled();
});

function RouteDestination() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output data-testid="destination">{location.pathname + location.search}</output>
      <button onClick={() => navigate(-1)}>Back</button>
    </>
  );
}

test.each(['Ended', 'Cancelled', 'Failed', 'Rejected', 'Missed'] as const)(
  'a %s direct call returns to its conversation and replaces the expired call route',
  state => {
    (useVoiceCall as jest.Mock).mockReturnValue({
      manager,
      state: snapshot({ call: { ...view, owned: true, state } }),
    });
    render(
      <MemoryRouter initialEntries={['/crm/dashboard', '/calls/call']}>
        <Routes>
          <Route path="/calls/:callId" element={<CallPage />} />
          <Route path="*" element={<RouteDestination />} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByTestId('destination')).toHaveTextContent('/crm/chat?groupId=7');
    expect(screen.queryByText('Bu sekmede aktif görüşme yok')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByTestId('destination')).toHaveTextContent('/crm/dashboard');
  },
);

test('leaving a group call page returns to the same conversation after the manager clears the active call', () => {
  (useVoiceCall as jest.Mock).mockReturnValue({ manager, state: snapshot({ call: null }) });
  const groupManager = { userId: 1, leave: jest.fn(), toggleMute: jest.fn() };
  let groupState: any = {
    call: { ...view, owned: true, isGroup: true, state: 'Connected', participants: [{ userId: 1, joinId: 'one' }] },
    online: true,
    connected: [],
    muted: false,
  };
  (useGroupVoiceCall as jest.Mock).mockImplementation(() => ({ manager: groupManager, state: groupState }));
  const tree = () => (
    <MemoryRouter initialEntries={['/calls/call']}>
      <Routes>
        <Route path="/calls/:callId" element={<CallPage />} />
        <Route path="*" element={<RouteDestination />} />
      </Routes>
    </MemoryRouter>
  );
  const rendered = render(tree());
  expect(screen.getByRole('region', { name: 'Görüşme katılımcıları' })).toBeInTheDocument();
  groupState = { ...groupState, call: null };
  rendered.rerender(tree());
  expect(screen.getByTestId('destination')).toHaveTextContent('/crm/chat?groupId=7');
});
test('unverified usage is a disabled action with a distinct explanation', () => {
  (useVoiceCall as jest.Mock).mockReturnValue({
    manager,
    state: snapshot({
      call: null,
      enabled: false,
      availability: { enabled: false, status: 'TelemetryUnavailable', reason: 'telemetry_unavailable', version: 1 },
    }),
  });
  render(<VoiceCallButton groupId={7} isGroup={false} />);
  expect(screen.getByRole('button', { name: /Kullanım bilgileri doğrulanıyor/ })).toBeDisabled();
});

test('direct call header and stage display the remote muted icon and clear it after unmute', () => {
  let current = snapshot({
    call: { ...view, owned: true, state: 'Connected' },
    remoteMuted: true,
    connection: 'connected',
  });
  (useVoiceCall as jest.Mock).mockImplementation(() => ({ manager, state: current }));
  const tree = () => (
    <MemoryRouter initialEntries={['/calls/call']}>
      <Routes>
        <Route path="/calls/:callId" element={<CallPage />} />
      </Routes>
    </MemoryRouter>
  );
  const rendered = render(tree());
  expect(screen.getAllByRole('img', { name: 'Bob · Mikrofon kapalı' })).toHaveLength(2);
  current = { ...current, remoteMuted: false };
  rendered.rerender(tree());
  expect(screen.queryByRole('img', { name: 'Bob · Mikrofon kapalı' })).toBeNull();
  expect(manager.toggleMute).not.toHaveBeenCalled();
});

test('incoming call can be declined with a quick message posted to the conversation', async () => {
  const fetchMock = jest.fn().mockResolvedValue({ ok: true });
  jest.spyOn(require('@/lib/api/apiClient'), 'authFetch').mockImplementation(fetchMock as never);
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Mesajla yanıtla' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Toplantıdayım, yazışabilir miyiz?' }));
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
    groupId: 7,
    message: 'Toplantıdayım, yazışabilir miyiz?',
  });
  expect(manager.end).toHaveBeenCalledTimes(1);
  expect(manager.accept).not.toHaveBeenCalled();
});

test('a failed quick message keeps the call ringing and says so', async () => {
  jest.spyOn(require('@/lib/api/apiClient'), 'authFetch').mockResolvedValue({ ok: false } as never);
  setup();
  fireEvent.click(screen.getByRole('button', { name: 'Mesajla yanıtla' }));
  fireEvent.change(screen.getByLabelText('Kendi mesajınız'), { target: { value: 'Sonra' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Gönder' }));
  });
  expect(screen.getByRole('alert')).toHaveTextContent('Mesaj gönderilemedi');
  expect(manager.end).not.toHaveBeenCalled();
});

test('a connected call that ends shows a summary with duration and a call-again action', () => {
  const connectedAt = new Date(Date.now() - 125000).toISOString();
  setup(snapshot({ call: { ...view, owned: true, state: 'Ended', connectedAt } }));
  expect(screen.getByText('Görüşme sona erdi')).toBeInTheDocument();
  expect(screen.getByText(/Bob · 02:0[45]/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Tekrar ara' }));
  expect(manager.dismiss).toHaveBeenCalled();
  expect(manager.start).toHaveBeenCalledWith(7);
});

test('a call that never connected keeps the plain status notice', () => {
  setup(snapshot({ call: { ...view, owned: true, state: 'Missed' } }));
  expect(screen.getByText('Yanıt yok')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Tekrar ara' })).toBeNull();
});

test('floating direct call card moves to another corner and remembers it', () => {
  window.localStorage.removeItem('taskrite.calls.floatingCorner');
  const { container } = setup(
    snapshot({ call: { ...view, owned: true, state: 'Connected' }, connection: 'connected' }),
  );
  const card = container.ownerDocument.querySelector('.tr-direct-call-floating')!;
  expect(card).toHaveClass('corner-bottom-right');
  fireEvent.click(screen.getByRole('button', { name: 'Kartı başka köşeye taşı' }));
  expect(card).toHaveClass('corner-bottom-left');
  expect(window.localStorage.getItem('taskrite.calls.floatingCorner')).toBe('bottom-left');
});
