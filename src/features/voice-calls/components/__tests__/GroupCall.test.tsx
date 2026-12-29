import React from 'react';
import { fireEvent, render as renderUI, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { GroupCallPanel, GroupVoiceCallButton } from '../GroupCallEntry';
import { GroupCallOverlay } from '../GroupCallOverlay';
import { GroupCallPage } from '../GroupCallPage';
import { useGroupVoiceCall, useVoiceCall } from '../../context/voiceCallContexts';
import type { CallView } from '../../types';

jest.mock('../../context/voiceCallContexts', () => ({ useGroupVoiceCall: jest.fn(), useVoiceCall: jest.fn() }));
jest.mock('../../hooks/groupCallHooks', () => ({
  useCallConversationName: () => 'Backend Ekibi',
  useSpeakingParticipants: () => new Set<number>(),
  useInputLevel: () => 0,
}));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'tr' }) }));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('../CallChatSidebar', () => ({ CallChatSidebar: () => null }));
jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
const manager = {
  userId: 4,
  join: jest.fn(),
  leave: jest.fn(),
  acceptIncoming: jest.fn(),
  declineIncoming: jest.fn(),
  toggleMute: jest.fn(),
  toggleCamera: jest.fn(),
  toggleScreen: jest.fn(),
  watch: jest.fn(),
  unwatch: jest.fn(),
};
const room: CallView = {
  id: 'room',
  groupId: 7,
  accountId: 20,
  productId: 10,
  callerId: 1,
  isGroup: true,
  state: 'Connected',
  owned: false,
  version: 1,
  createdAt: '',
  connectedAt: '',
  members: [1, 2, 3, 4].map(userId => ({ userId, name: `Member ${userId}` })),
  participants: [1, 2, 3].map(userId => ({ userId, joinId: String(userId) })),
};
const state = (patch = {}) => ({
  calls: { 7: room },
  call: null,
  online: true,
  busy: false,
  muted: false,
  connected: [],
  audio: [],
  error: null,
  ...patch,
});
function render(ui: React.ReactElement, route = '/crm/dashboard') {
  const result = renderUI(<MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>);
  return {
    ...result,
    rerender: (next: React.ReactElement) =>
      result.rerender(<MemoryRouter initialEntries={[route]}>{next}</MemoryRouter>),
  };
}
beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getDisplayMedia: jest.fn() } });
  (useGroupVoiceCall as jest.Mock).mockReturnValue({ manager, state: state() });
  (useVoiceCall as jest.Mock).mockReturnValue({ state: { online: true, enabled: true, busy: false, call: null } });
});
afterEach(() => jest.restoreAllMocks());
test('fourth member sees the three active members and can join an ongoing conversation', () => {
  render(<GroupCallPanel groupId={7} />);
  expect(screen.getByText(/3 kişi/)).toBeInTheDocument();
  expect(screen.getByText('Member 1, Member 2, Member 3')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Görüşmeye katıl' }));
  expect(manager.join).not.toHaveBeenCalled();
  expect(screen.getByRole('dialog', { name: 'Backend Ekibi' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Katıl' }));
  expect(manager.join).toHaveBeenCalledWith(7);
  expect(screen.queryByRole('dialog')).toBeNull();
});
test('an active participant can mute or leave and then sees the rejoin action', () => {
  (useGroupVoiceCall as jest.Mock).mockReturnValue({ manager, state: state({ call: { ...room, owned: true } }) });
  const tree = render(<GroupCallPanel groupId={7} />);
  fireEvent.click(screen.getByRole('button', { name: 'Mikrofonu kapat' }));
  expect(manager.toggleMute).toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Görüşmeden ayrıl' }));
  expect(manager.leave).toHaveBeenCalled();
  (useGroupVoiceCall as jest.Mock).mockReturnValue({ manager, state: state() });
  tree.rerender(<GroupCallPanel groupId={7} />);
  expect(screen.getByRole('button', { name: 'Görüşmeye katıl' })).toBeEnabled();
});
test('group action discovers active calls and does not join automatically', () => {
  const tree = render(<GroupVoiceCallButton groupId={7} />);
  expect(manager.watch).toHaveBeenCalledWith(7);
  expect(manager.join).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Görüşmeye katıl' }));
  expect(manager.join).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Katıl' }));
  expect(manager.join).toHaveBeenCalledWith(7);
  tree.unmount();
  expect(manager.unwatch).toHaveBeenCalledWith(7);
});
test('sibling tab and direct call ownership prevent concurrent joins', () => {
  (useVoiceCall as jest.Mock).mockReturnValue({ state: { enabled: true, call: { state: 'Connected' } } });
  const tree = render(<GroupCallPanel groupId={7} />);
  expect(screen.getByRole('button', { name: 'Görüşmeye katıl' })).toBeDisabled();
  (useVoiceCall as jest.Mock).mockReturnValue({ state: { enabled: true, call: null } });
  (useGroupVoiceCall as jest.Mock).mockReturnValue({
    manager,
    state: state({ calls: { 7: { ...room, participants: [...room.participants!, { userId: 4, joinId: 'four' }] } } }),
  });
  tree.rerender(<GroupCallPanel groupId={7} />);
  expect(screen.getByRole('button', { name: 'Başka sekmede açık' })).toBeDisabled();
});

test('floating group card shares direct call controls, can minimize, and keeps media ownership', () => {
  (useGroupVoiceCall as jest.Mock).mockReturnValue({ manager, state: state({ call: { ...room, owned: true } }) });
  render(<GroupCallOverlay />);
  expect(document.querySelector('.tr-call-floating .tr-call-card')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Görüşmeyi aç' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Paneli küçült' }));
  expect(screen.getByRole('button', { name: 'Görüşmeyi aç' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Paneli genişlet' })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('button', { name: 'Grup sohbetini aç' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Mikrofonu kapat' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Görüşmeden ayrıl' })).toBeInTheDocument();
  expect(manager.leave).not.toHaveBeenCalled();
});

test('expanded group page displays all participants and does not create new media sessions', () => {
  (useGroupVoiceCall as jest.Mock).mockReturnValue({
    manager,
    state: state({
      call: { ...room, owned: true, participants: [1, 2, 3, 4].map(userId => ({ userId, joinId: String(userId) })) },
      connected: [1, 2, 3],
    }),
  });
  render(<GroupCallPage />);
  expect(screen.getByRole('region', { name: 'Görüşme katılımcıları' })).toBeInTheDocument();
  expect(screen.getAllByRole('article')).toHaveLength(4);
  expect(screen.getByText('Siz')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Küçült' })).toBeInTheDocument();
  expect(manager.join).not.toHaveBeenCalled();
});

test('group call page and matching chat suppress duplicate floating controls', () => {
  (useGroupVoiceCall as jest.Mock).mockReturnValue({ manager, state: state({ call: { ...room, owned: true } }) });
  const tree = render(<GroupCallOverlay />, '/calls/room');
  expect(document.querySelector('.tr-call-floating')).toBeNull();
  tree.unmount();
  render(<GroupCallOverlay />, '/crm/chat?groupId=7');
  expect(document.querySelector('.tr-call-floating')).toBeNull();
});

test('group controls expose camera and screen actions without starting captures automatically', () => {
  (useGroupVoiceCall as jest.Mock).mockReturnValue({ manager, state: state({ call: { ...room, owned: true } }) });
  render(<GroupCallPanel groupId={7} />);
  expect(manager.toggleCamera).not.toHaveBeenCalled();
  expect(manager.toggleScreen).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Kamerayı aç' }));
  fireEvent.click(screen.getByRole('button', { name: 'Ekran paylaş' }));
  expect(manager.toggleCamera).toHaveBeenCalledTimes(1);
  expect(manager.toggleScreen).toHaveBeenCalledTimes(1);
});

test('a pending F5 cleanup offers a retry action instead of a permanently disabled other-tab action', () => {
  (useGroupVoiceCall as jest.Mock).mockReturnValue({
    manager,
    state: state({
      cleanupPending: true,
      calls: { 7: { ...room, participants: [...room.participants!, { userId: 4, joinId: 'old-join' }] } },
    }),
  });
  render(<GroupCallPanel groupId={7} />);
  fireEvent.click(screen.getByRole('button', { name: 'Tekrar bağlan' }));
  expect(manager.join).toHaveBeenCalledWith(7);
  expect(screen.queryByRole('button', { name: 'Başka sekmede açık' })).toBeNull();
});

test('camera previews and multiple screens remain independent while switching the shared screen', () => {
  const track = { stop: jest.fn() };
  const camera = { getTracks: () => [track] } as unknown as MediaStream;
  const remoteCamera = { getTracks: () => [track] } as unknown as MediaStream;
  const localScreen = { getTracks: () => [track] } as unknown as MediaStream;
  const remoteScreen = { getTracks: () => [track] } as unknown as MediaStream;
  let current = state({
    call: { ...room, owned: true, participants: [1, 2, 3, 4].map(userId => ({ userId, joinId: String(userId) })) },
    connected: [1, 2, 3],
    localCamera: camera,
    localScreen,
    video: [{ userId: 1, camera: remoteCamera, screen: remoteScreen, cameraEnabled: true, sharing: true }],
  });
  (useGroupVoiceCall as jest.Mock).mockImplementation(() => ({ manager, state: current }));
  const tree = render(<GroupCallPage />);
  const localPreview = screen.getByLabelText('Kamera önizlemeniz');
  const remotePreview = screen.getByLabelText('Member 1 · Kamera');
  const shareVideo = screen.getByLabelText('Paylaşılan ekran');
  const strip = screen.getByRole('group', { name: 'Katılımcı kartları' });
  expect(strip).toHaveClass('with-screen');
  Object.defineProperties(strip, { scrollWidth: { value: 560 }, clientWidth: { value: 240 } });
  fireEvent.keyDown(strip, { key: 'End' });
  expect(strip.scrollLeft).toBe(320);
  fireEvent.keyDown(strip, { key: 'Home' });
  expect(strip.scrollLeft).toBe(0);
  fireEvent.click(screen.getByRole('button', { name: 'Member 1' }));
  expect((screen.getByLabelText('Paylaşılan ekran') as HTMLVideoElement).srcObject).toBe(remoteScreen);
  expect((screen.getByLabelText('Kamera önizlemeniz') as HTMLVideoElement).srcObject).toBe(camera);
  expect((screen.getByLabelText('Member 1 · Kamera') as HTMLVideoElement).srcObject).toBe(remoteCamera);
  expect(screen.getByLabelText('Paylaşılan ekran').parentElement).not.toHaveClass('is-local');
  current = state({
    ...current,
    video: [{ userId: 1, camera: remoteCamera, screen: remoteScreen, cameraEnabled: true, sharing: false }],
  });
  tree.rerender(<GroupCallPage />);
  expect((screen.getByLabelText('Paylaşılan ekran') as HTMLVideoElement).srcObject).toBe(localScreen);
  expect(screen.getByLabelText('Paylaşılan ekran')).toBe(shareVideo);
  expect(screen.getByLabelText('Kamera önizlemeniz')).toBe(localPreview);
  expect(screen.getByLabelText('Member 1 · Kamera')).toBe(remotePreview);
  current = state({
    ...current,
    video: [{ userId: 1, camera: remoteCamera, screen: remoteScreen, cameraEnabled: true, sharing: true }],
  });
  tree.rerender(<GroupCallPage />);
  expect((screen.getByLabelText('Paylaşılan ekran') as HTMLVideoElement).srcObject).toBe(localScreen);
  current = state({
    ...current,
    localScreen: null,
    video: [{ userId: 1, camera: remoteCamera, cameraEnabled: true, sharing: false }],
  });
  tree.rerender(<GroupCallPage />);
  expect(screen.getByRole('group', { name: 'Katılımcı kartları' })).not.toHaveClass('with-screen');
  expect(screen.getByLabelText('Kamera önizlemeniz')).toBe(localPreview);
  expect(screen.getByLabelText('Member 1 · Kamera')).toBe(remotePreview);
  tree.unmount();
  expect(track.stop).not.toHaveBeenCalled();
});

test('incoming group invitation shares the direct call notification design and decline never calls leave', () => {
  (useGroupVoiceCall as jest.Mock).mockReturnValue({ manager, state: state({ incoming: room }) });
  const input = document.createElement('input');
  document.body.appendChild(input);
  input.focus();
  render(<GroupCallOverlay />);
  expect(screen.getByRole('region', { name: 'Gelen grup araması' })).toBeInTheDocument();
  expect(document.querySelector('.tr-call-incoming-notification .tr-call-incoming')).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('Member 1');
  expect(input).toHaveFocus();
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Reddet' }));
  expect(manager.declineIncoming).toHaveBeenCalledTimes(1);
  expect(manager.leave).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Katıl' }));
  expect(manager.acceptIncoming).toHaveBeenCalledTimes(1);
  expect(manager.toggleCamera).not.toHaveBeenCalled();
  input.remove();
});

test('group invitations do not interrupt an existing direct call', () => {
  (useGroupVoiceCall as jest.Mock).mockReturnValue({ manager, state: state({ incoming: room }) });
  (useVoiceCall as jest.Mock).mockReturnValue({ state: { enabled: true, call: { state: 'Connected' } } });
  render(<GroupCallOverlay />);
  expect(screen.queryByRole('region', { name: 'Gelen grup araması' })).toBeNull();
  expect(manager.acceptIncoming).not.toHaveBeenCalled();
});

test('group participant tiles show independent local and remote microphone mute indicators', () => {
  const call = { ...room, owned: true, participants: [1, 2, 3, 4].map(userId => ({ userId, joinId: String(userId) })) };
  let current = state({ call, muted: true, connected: [1, 2, 3], video: [{ userId: 1, muted: true }] });
  (useGroupVoiceCall as jest.Mock).mockImplementation(() => ({ manager, state: current }));
  const tree = render(<GroupCallPage />);
  expect(screen.getByRole('img', { name: 'Member 1 · Mikrofon kapalı' })).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Member 4 · Mikrofon kapalı' })).toBeInTheDocument();
  current = state({ ...current, video: [{ userId: 1, muted: false }] });
  tree.rerender(<GroupCallPage />);
  expect(screen.queryByRole('img', { name: 'Member 1 · Mikrofon kapalı' })).toBeNull();
  expect(screen.getByRole('img', { name: 'Member 4 · Mikrofon kapalı' })).toBeInTheDocument();
  expect(manager.toggleMute).not.toHaveBeenCalled();
});

test('group chat panel and compact floating card also show remote mute indicators', () => {
  (useGroupVoiceCall as jest.Mock).mockReturnValue({
    manager,
    state: state({ call: { ...room, owned: true }, video: [{ userId: 1, muted: true }] }),
  });
  const tree = render(<GroupCallPanel groupId={7} />);
  expect(screen.getByRole('img', { name: 'Member 1 · Mikrofon kapalı' })).toBeInTheDocument();
  tree.unmount();
  render(<GroupCallOverlay />);
  expect(screen.getByRole('img', { name: 'Member 1 · Mikrofon kapalı' })).toBeInTheDocument();
});

test('lobby can be cancelled without joining and Escape closes it', () => {
  render(<GroupCallPanel groupId={7} />);
  fireEvent.click(screen.getByRole('button', { name: 'Görüşmeye katıl' }));
  fireEvent.click(screen.getByRole('button', { name: 'Vazgeç' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Görüşmeye katıl' }));
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(manager.join).not.toHaveBeenCalled();
});

test('call page shows the conversation name, a labelled control bar and keyboard shortcuts outside text fields', () => {
  (useGroupVoiceCall as jest.Mock).mockReturnValue({
    manager,
    state: state({
      call: { ...room, owned: true, participants: [1, 4].map(userId => ({ userId, joinId: String(userId) })) },
      connected: [1],
    }),
  });
  render(<GroupCallPage />);
  expect(screen.getByText('Backend Ekibi')).toBeInTheDocument();
  expect(screen.getByRole('toolbar', { name: 'Görüşme kontrolleri' })).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'm' });
  expect(manager.toggleMute).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(window, { key: 'v' });
  expect(manager.toggleCamera).toHaveBeenCalledTimes(1);
  const input = document.createElement('textarea');
  document.body.appendChild(input);
  fireEvent.keyDown(input, { key: 'm' });
  expect(manager.toggleMute).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(window, { key: 'm', ctrlKey: true });
  expect(manager.toggleMute).toHaveBeenCalledTimes(1);
  input.remove();
});

test('waiting state lists members who have not joined, and the side panel toggles participants', () => {
  (useGroupVoiceCall as jest.Mock).mockReturnValue({
    manager,
    state: state({ call: { ...room, owned: true, participants: [{ userId: 4, joinId: '4' }] }, connected: [] }),
  });
  render(<GroupCallPage />);
  expect(screen.getByText('Diğer katılımcılar bekleniyor')).toBeInTheDocument();
  expect(screen.getAllByText('Katılmadı')).toHaveLength(3);
  fireEvent.click(screen.getByRole('button', { name: 'Katılımcılar' }));
  expect(screen.getByRole('complementary', { name: 'Katılımcılar' })).toBeInTheDocument();
  expect(screen.getByRole('tab', { name: /Katılımcılar/ })).toHaveAttribute('aria-selected', 'true');
  fireEvent.click(screen.getByRole('tab', { name: 'Sohbet' }));
  expect(screen.queryByRole('complementary', { name: 'Katılımcılar' })).toBeNull();
  fireEvent.click(screen.getByRole('tab', { name: /Katılımcılar/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Katılımcılar' }));
  expect(screen.queryByRole('complementary', { name: 'Katılımcılar' })).toBeNull();
});

test('sharing your own screen shows a status card with a stop action instead of a large mirror', () => {
  const track = { stop: jest.fn() };
  const localScreen = { getTracks: () => [track] } as unknown as MediaStream;
  (useGroupVoiceCall as jest.Mock).mockReturnValue({
    manager,
    state: state({ call: { ...room, owned: true }, connected: [1, 2], localScreen, video: [] }),
  });
  render(<GroupCallPage />);
  expect(screen.getByText('Ekranınızı paylaşıyorsunuz')).toBeInTheDocument();
  expect(document.querySelector('.tr-call-stage')).toHaveClass('is-sharing-local');
  fireEvent.click(screen.getByRole('button', { name: 'Ekran paylaşımını durdur' }));
  expect(manager.toggleScreen).toHaveBeenCalledTimes(1);
  expect(track.stop).not.toHaveBeenCalled();
});

test('call errors appear inside the call page instead of the global corner notice', () => {
  (useGroupVoiceCall as jest.Mock).mockReturnValue({
    manager: { ...manager, dismissError: jest.fn() },
    state: state({
      call: { ...room, owned: true },
      error: 'Kamera başka bir uygulama tarafından kullanılıyor olabilir. Sesli görüşme devam ediyor.',
    }),
  });
  render(
    <>
      <GroupCallPage />
      <GroupCallOverlay />
    </>,
    '/calls/room',
  );
  const alerts = screen.getAllByRole('alert');
  expect(alerts).toHaveLength(1);
  expect(alerts[0]).toHaveTextContent('başka bir uygulama');
  expect(document.querySelector('.tr-call-notice')).toBeNull();
});

test('group page raises a hand, shows raised hands and flags a participant with a poor connection', () => {
  const toggleHand = jest.fn();
  const call = { ...room, owned: true, participants: [1, 2, 4].map(userId => ({ userId, joinId: String(userId) })) };
  (useGroupVoiceCall as jest.Mock).mockReturnValue({
    manager: { ...manager, toggleHand },
    state: state({
      call,
      connected: [1, 2],
      roundTrip: { 1: 80, 2: 420 },
      video: [{ userId: 1, camera: null, screen: null, cameraEnabled: false, sharing: false, handRaised: true }],
    }),
  });
  render(<GroupCallPage />, '/calls/room');
  fireEvent.click(screen.getByRole('button', { name: 'El kaldır' }));
  expect(toggleHand).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('img', { name: 'El kaldırdı' })).toBeInTheDocument();
  expect(screen.getByText('Bağlantı zayıf')).toBeInTheDocument();
  expect(screen.getByText(/420 ms/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Katılımcılar' }));
  expect(screen.getByText(/El kaldırdı$/)).toBeInTheDocument();
  expect(screen.getByText('Zayıf bağlantı · 420 ms')).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'h' });
  expect(toggleHand).toHaveBeenCalledTimes(2);
});

test('members who have not joined can be rung again from the participants panel', () => {
  const ring = jest.fn();
  (useGroupVoiceCall as jest.Mock).mockReturnValue({
    manager: { ...manager, ring },
    state: state({
      call: { ...room, owned: true, participants: [1, 2, 4].map(userId => ({ userId, joinId: String(userId) })) },
      connected: [1, 2],
    }),
  });
  render(<GroupCallPage />, '/calls/room');
  fireEvent.click(screen.getByRole('button', { name: 'Katılımcılar' }));
  const button = screen.getByRole('button', { name: 'Member 3 · Tekrar çağır' });
  fireEvent.click(button);
  expect(ring).toHaveBeenCalledWith(3);
  expect(button).toBeDisabled();
  expect(button).toHaveTextContent('Çağrıldı');
});

test('leaving a group call shows a summary with time and participants and can rejoin while the room lasts', () => {
  const join = jest.fn();
  const joined = { ...room, owned: true, participants: [1, 2, 4].map(userId => ({ userId, joinId: String(userId) })) };
  let current = state({ call: joined, calls: { 7: joined } });
  (useGroupVoiceCall as jest.Mock).mockImplementation(() => ({ manager: { ...manager, join }, state: current }));
  const tree = render(<GroupCallOverlay />);
  current = state({
    call: { ...joined, version: 2, participants: [1, 2, 3, 4].map(userId => ({ userId, joinId: String(userId) })) },
    calls: { 7: joined },
  });
  tree.rerender(<GroupCallOverlay />);
  expect(screen.queryByText('Görüşmeden ayrıldınız')).toBeNull();
  current = state({ call: null, calls: { 7: { ...room, version: 3 } } });
  tree.rerender(<GroupCallOverlay />);
  expect(screen.getByText('Görüşmeden ayrıldınız')).toBeInTheDocument();
  expect(screen.getByText('Backend Ekibi · 00:00 · 4 katılımcı')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Tekrar katıl' }));
  expect(join).toHaveBeenCalledWith(7);
  expect(screen.queryByText('Görüşmeden ayrıldınız')).toBeNull();
});

test('a group call that ended shows a closing summary without rejoin, and errors replace the summary', () => {
  const joined = { ...room, owned: true };
  let current = state({ call: joined });
  (useGroupVoiceCall as jest.Mock).mockImplementation(() => ({ manager, state: current }));
  const tree = render(<GroupCallOverlay />);
  current = state({ call: null, calls: {} });
  tree.rerender(<GroupCallOverlay />);
  expect(screen.getByText('Görüşme bitti')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Tekrar katıl' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Kapat' }));
  expect(screen.queryByText('Görüşme bitti')).toBeNull();

  current = state({ call: joined });
  tree.rerender(<GroupCallOverlay />);
  current = state({ call: null, calls: {}, error: 'Ses bağlantısı kurulamadı. Tekrar katılabilirsiniz.' });
  tree.rerender(<GroupCallOverlay />);
  expect(screen.queryByText('Görüşme bitti')).toBeNull();
  expect(screen.getByRole('alert')).toBeInTheDocument();
});
