import userEvent from '@testing-library/user-event';
import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import CalendarPlanner from '../CalendarPlanner';
import * as api from '../../api/calendarApi';
import { buildCalendarCopy } from '../../utils/copy';
import type { CalendarEventDetail } from '../../types';
import { calendarClock } from '../../utils/scheduling';
// Fixtures use October 2026 dates; validation compares reminders with this pinned clock.
beforeAll(() => {
  calendarClock.now = () => new Date(2026, 8, 1);
});
afterAll(() => {
  calendarClock.now = () => new Date();
});

const originalResizeObserver = global.ResizeObserver;
beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});
afterAll(() => {
  global.ResizeObserver = originalResizeObserver;
});
const mockNotify = jest.fn();
let mockParams = new URLSearchParams('view=agenda');
const mockSetParams = jest.fn();
const mockNavigate = jest.fn();
let mockCurrentProductId = 1;
let mockCurrentUserId = 7;
let mockCurrentAccountId = 1;
const mockHub = { invoke: jest.fn().mockResolvedValue(undefined), on: jest.fn(), off: jest.fn() };
jest.mock('react-router-dom', () => ({
  useLocation: () => ({ pathname: '/crm/calendar', search: '?view=agenda' }),
  useNavigate: () => mockNavigate,
  useSearchParams: () => [mockParams, mockSetParams],
}));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({
    currentProductId: mockCurrentProductId,
    currentAccountId: mockCurrentAccountId,
    currentProduct: 'Payments',
  }),
}));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: mockCurrentUserId } }) }));
jest.mock('@/context/NotificationContext', () => ({ useNotification: () => ({ addNotification: mockNotify }) }));
jest.mock('@/context/LanguageContext', () => ({
  useI18n: () => ({ locale: 'en', t: jest.requireActual('@/i18n').getT('en') }),
}));
jest.mock('@/context/ChatHubContext', () => ({ useChatHub: () => ({ connection: mockHub, isConnected: true }) }));
jest.mock('../../api/calendarApi');
const copy = buildCalendarCopy('en');
const detail: CalendarEventDetail = {
  id: 1,
  productId: 1,
  ownerUserId: 7,
  title: 'Planning review',
  startDateTime: '2026-10-15T09:00:00',
  endDateTime: '2026-10-15T10:00:00',
  allDay: false,
  eventType: 'Meeting',
  visibility: 'Private',
  isOwner: true,
  isInvited: false,
  participantCount: 0,
  isTaskBacked: false,
  canEdit: true,
  canDelete: true,
  participants: [],
  notes: [],
  reminders: [],
  priority: 'Medium',
  status: 'Planned',
};

beforeEach(() => {
  mockCurrentProductId = 1;
  mockCurrentUserId = 7;
  mockCurrentAccountId = 1;
  mockParams = new URLSearchParams('view=agenda');
  (api.fetchCalendarEvents as jest.Mock).mockResolvedValue([detail]);
  (api.fetchCalendarAgenda as jest.Mock).mockResolvedValue([{ ...detail, source: 'event', type: 'Meeting' }]);
  (api.fetchCalendarTasks as jest.Mock).mockResolvedValue([]);
  (api.fetchCalendarInvitations as jest.Mock).mockResolvedValue([]);
  (api.fetchProductUsersForCalendar as jest.Mock).mockResolvedValue([]);
  (api.fetchCalendarEventDetail as jest.Mock).mockResolvedValue(detail);
  (api.createCalendarEvent as jest.Mock).mockResolvedValue({ id: 2 });
  (api.updateCalendarEvent as jest.Mock).mockResolvedValue({ id: 1 });
  (api.deleteCalendarEvent as jest.Mock).mockResolvedValue({ success: true });
  (api.saveEventNote as jest.Mock).mockResolvedValue({ id: 1 });
  mockHub.invoke.mockResolvedValue(undefined);
});

async function openPlannerEvent() {
  render(<CalendarPlanner />);
  const button = await screen.findByRole('button', { name: /Planning review/ });
  await act(async () => {
    fireEvent.click(button);
  });
  await screen.findByRole('heading', { name: 'Planning review' });
}

it('creates through the existing API and surfaces backend errors without closing the form', async () => {
  render(<CalendarPlanner />);
  await screen.findByRole('button', { name: /Planning review/ });
  fireEvent.click(screen.getByRole('button', { name: new RegExp(copy.createEvent) }));
  fireEvent.change(screen.getByRole('textbox', { name: /Title/ }), { target: { value: 'New plan' } });
  (api.createCalendarEvent as jest.Mock).mockRejectedValueOnce(new Error('Participant limit reached'));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: copy.createEvent }));
  });
  expect(await screen.findByRole('alert')).toHaveTextContent('Participant limit reached');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: copy.createEvent }));
  });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(api.createCalendarEvent).toHaveBeenLastCalledWith(
    expect.objectContaining({ productId: 1, title: 'New plan', participantUserIds: [] }),
  );
});

it('edits and deletes using the selected event permissions and existing handlers', async () => {
  await openPlannerEvent();
  fireEvent.click(screen.getByRole('button', { name: copy.edit }));
  fireEvent.change(screen.getByRole('textbox', { name: /Title/ }), { target: { value: 'Updated plan' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: copy.updateEvent }));
  });
  expect(api.updateCalendarEvent).toHaveBeenCalledWith(
    1,
    expect.objectContaining({ title: 'Updated plan', startDateTime: '2026-10-15T09:00' }),
  );
  fireEvent.click(screen.getByRole('button', { name: copy.moreActions }));
  fireEvent.click(screen.getByRole('menuitem', { name: copy.delete }));
  expect(api.deleteCalendarEvent).not.toHaveBeenCalled();
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: copy.delete }));
  });
  expect(api.deleteCalendarEvent).toHaveBeenCalledWith(1);
});

it('saves meeting notes and retains product-scoped SignalR subscription', async () => {
  await openPlannerEvent();
  fireEvent.click(screen.getByText(copy.notes));
  fireEvent.change(screen.getByRole('textbox', { name: copy.notes }), { target: { value: 'Confirm rollout owner' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: copy.addNote }));
  });
  expect(api.saveEventNote).toHaveBeenCalledWith(1, null, { note: 'Confirm rollout owner' });
  expect(mockHub.invoke).toHaveBeenCalledWith('JoinProductGroup', 1);
  expect(mockHub.on).toHaveBeenCalledWith('CalendarChanged', expect.any(Function));
});

it('retains edit participants outside the directory and every advanced value in the PUT payload', async () => {
  const edited = {
    ...detail,
    relatedTaskId: 81,
    reminderMinutes: 37,
    color: '#123abc',
    priority: 'High',
    status: 'Confirmed',
    eventType: 'Focus',
    visibility: 'Team',
    allDay: true,
    participants: [
      { id: 1, userId: 7, displayName: 'Organizer', isOrganizer: true, invitationStatus: 'Accepted' },
      { id: 2, userId: 99, displayName: 'Unavailable member', isOrganizer: false, invitationStatus: 'Pending' },
    ],
  };
  (api.fetchCalendarEventDetail as jest.Mock).mockResolvedValue(edited);
  (api.fetchProductUsersForCalendar as jest.Mock).mockResolvedValue([
    { userId: 8, name: 'Ada Lovelace', email: 'ada@example.test' },
  ]);
  await openPlannerEvent();
  fireEvent.click(screen.getByRole('button', { name: copy.edit }));
  fireEvent.click(screen.getByRole('button', { name: copy.invitePeople }));
  userEvent.click(await screen.findByRole('option', { name: /Ada Lovelace/ }));
  fireEvent.keyDown(screen.getByRole('combobox', { name: copy.searchParticipants }), { key: 'Escape' });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: copy.updateEvent }));
  });
  expect(api.updateCalendarEvent).toHaveBeenCalledWith(
    1,
    expect.objectContaining({
      participantUserIds: [99, 8],
      relatedTaskId: 81,
      reminderMinutes: 37,
      color: '#123abc',
      priority: 'High',
      status: 'Confirmed',
      eventType: 'Focus',
      visibility: 'Team',
      allDay: true,
    }),
  );
  expect((api.updateCalendarEvent as jest.Mock).mock.calls[0][1]).not.toHaveProperty('productId');
});

it('submits selected numeric IDs once while saving and refreshes after creation', async () => {
  (api.fetchProductUsersForCalendar as jest.Mock).mockResolvedValue([{ userId: 8, name: 'Ada Lovelace' }]);
  let finish: (value: { id: number }) => void = () => undefined;
  (api.createCalendarEvent as jest.Mock).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  render(<CalendarPlanner />);
  await screen.findByRole('button', { name: /Planning review/ });
  fireEvent.click(screen.getByRole('button', { name: new RegExp(copy.createEvent) }));
  fireEvent.change(screen.getByRole('textbox', { name: /Title/ }), { target: { value: 'With participants' } });
  fireEvent.click(screen.getByRole('button', { name: copy.invitePeople }));
  userEvent.click(await screen.findByRole('option', { name: /Ada Lovelace/ }));
  fireEvent.keyDown(screen.getByRole('combobox', { name: copy.searchParticipants }), { key: 'Escape' });
  const before = (api.fetchCalendarEvents as jest.Mock).mock.calls.length;
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: copy.createEvent }));
  const savingButton = screen.getByRole('button', { name: copy.savingPlan });
  expect(savingButton).toBeDisabled();
  fireEvent.click(savingButton);
  expect(api.createCalendarEvent).toHaveBeenCalledTimes(1);
  expect(api.createCalendarEvent).toHaveBeenCalledWith(
    expect.objectContaining({ participantUserIds: [8], productId: 1 }),
  );
  await act(async () => {
    finish({ id: 2 });
  });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(api.fetchCalendarEvents).toHaveBeenCalledTimes(before + 1);
});

test('a failed calendar load is distinct from empty and offers one explicit Retry', async () => {
  (api.fetchCalendarEvents as jest.Mock).mockRejectedValueOnce(Object.assign(new Error('503'), { status: 503 }));
  render(<CalendarPlanner />);
  await screen.findByText('Calendar could not be loaded');
  expect(screen.queryByText('Planning review')).not.toBeInTheDocument();
  expect(api.fetchCalendarEvents).toHaveBeenCalledTimes(1);
  const before = (api.fetchCalendarEvents as jest.Mock).mock.calls.length;
  fireEvent.click(screen.getByText('Try again'));
  await screen.findByText('Planning review');
  expect(api.fetchCalendarEvents).toHaveBeenCalledTimes(before + 1);
});
test('a forbidden calendar load explains access without showing old content', async () => {
  (api.fetchCalendarEvents as jest.Mock).mockRejectedValueOnce(Object.assign(new Error('denied'), { status: 403 }));
  render(<CalendarPlanner />);
  await screen.findByText(/You no longer have permission/);
  expect(screen.queryByText('Planning review')).not.toBeInTheDocument();
});

test('measures planner refresh fan-out for a same-product SignalR burst', async () => {
  render(<CalendarPlanner />);
  await screen.findByRole('button', { name: /Planning review/ });
  const handler = [...mockHub.on.mock.calls].reverse().find(([event]) => event === 'CalendarChanged')![1];
  const reads = [
    api.fetchCalendarEvents,
    api.fetchCalendarTasks,
    api.fetchCalendarAgenda,
    api.fetchCalendarInvitations,
    api.fetchProductUsersForCalendar,
  ] as jest.Mock[];
  const before = reads.map(read => read.mock.calls.length);
  (api.fetchCalendarAgenda as jest.Mock).mockResolvedValue([
    { ...detail, title: 'Latest canonical event', source: 'event', type: 'Meeting' },
  ]);
  await act(async () => {
    for (let eventId = 10; eventId < 20; eventId++) handler({ productId: 1, eventId, action: 'updated' });
    await new Promise(resolve => setTimeout(resolve, 250));
  });
  const invocations = reads.map((read, index) => read.mock.calls.length - before[index]);
  console.log(
    'TR_PERF_CALENDAR_BURST',
    JSON.stringify({
      events: 10,
      invocations,
      total: invocations.reduce((sum, count) => sum + count, 0),
      evidence: 'jsdom; actual page handler; mocked API; not HTTP timing',
    }),
  );
  expect(invocations).toEqual([1, 1, 1, 1, 0]);
  expect(screen.getByRole('button', { name: /Latest canonical event/ })).toBeInTheDocument();
});

test('does not queue planner reads for another product and cancels queued reads on unmount', async () => {
  const { unmount } = render(<CalendarPlanner />);
  await screen.findByRole('button', { name: /Planning review/ });
  const handler = [...mockHub.on.mock.calls].reverse().find(([event]) => event === 'CalendarChanged')![1];
  const before = (api.fetchCalendarEvents as jest.Mock).mock.calls.length;
  await act(async () => {
    handler({ productId: 2, eventId: 1, action: 'updated' });
    await new Promise(resolve => setTimeout(resolve, 250));
  });
  expect(api.fetchCalendarEvents).toHaveBeenCalledTimes(before);
  act(() => {
    handler({ productId: 1, eventId: 1, action: 'updated' });
  });
  unmount();
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 250));
  });
  expect(api.fetchCalendarEvents).toHaveBeenCalledTimes(before);
  expect(mockHub.off).toHaveBeenCalledWith('CalendarChanged', handler);
});

test('closes a deleted selected event immediately while coalescing its planner refresh', async () => {
  await openPlannerEvent();
  const handler = [...mockHub.on.mock.calls].reverse().find(([event]) => event === 'CalendarChanged')![1];
  const before = (api.fetchCalendarEvents as jest.Mock).mock.calls.length;
  const detailReads = (api.fetchCalendarEventDetail as jest.Mock).mock.calls.length;
  act(() => {
    handler({ productId: 1, eventId: 1, action: 'deleted' });
  });
  expect(screen.queryByRole('heading', { name: 'Planning review' })).not.toBeInTheDocument();
  expect(api.fetchCalendarEvents).toHaveBeenCalledTimes(before);
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 250));
  });
  expect(api.fetchCalendarEvents).toHaveBeenCalledTimes(before + 1);
  expect(api.fetchCalendarEventDetail).toHaveBeenCalledTimes(detailReads);
});

test('cancels the old product burst when switching products', async () => {
  const { rerender } = render(<CalendarPlanner />);
  await screen.findByRole('button', { name: /Planning review/ });
  const handler = [...mockHub.on.mock.calls].reverse().find(([event]) => event === 'CalendarChanged')![1];
  const before = (api.fetchCalendarEvents as jest.Mock).mock.calls.length;
  act(() => {
    handler({ productId: 1, eventId: 10, action: 'updated' });
  });
  mockCurrentProductId = 2;
  rerender(<CalendarPlanner />);
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 250));
  });
  expect(api.fetchCalendarEvents).toHaveBeenCalledTimes(before + 1);
  expect(api.fetchCalendarEvents).toHaveBeenLastCalledWith(
    expect.objectContaining({ productId: 2 }),
    expect.any(AbortSignal),
  );
  expect(mockHub.off).toHaveBeenCalledWith('CalendarChanged', handler);
});

function deferredDetail() {
  let resolve!: (record: CalendarEventDetail) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<CalendarEventDetail>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

const hubChange = (eventId: number, action: string) => {
  const [, handler] = [...mockHub.on.mock.calls].reverse().find(([event]) => event === 'CalendarChanged')!;
  handler({ productId: 1, eventId, action });
};

test.each(['Escape', 'Close'] as const)(
  '%s invalidates a pending detail even if its transport still resolves',
  async dismissal => {
    const pending = deferredDetail();
    (api.fetchCalendarEventDetail as jest.Mock).mockReturnValueOnce(pending.promise);
    render(<CalendarPlanner />);
    const event = await screen.findByRole('button', { name: /Planning review/ });
    event.focus();
    fireEvent.click(event);
    const drawer = await screen.findByRole('dialog');
    if (dismissal === 'Escape') userEvent.keyboard('{Escape}');
    else fireEvent.click(within(drawer).getByRole('button', { name: copy.close }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect((api.fetchCalendarEventDetail as jest.Mock).mock.calls[0][2].aborted).toBe(true);
    await act(async () => {
      pending.resolve(detail);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(event).toHaveFocus());
  },
);

test('A → B → A ignores both older generations even after the same id is chosen again', async () => {
  const oldA = deferredDetail();
  const oldB = deferredDetail();
  const newA = deferredDetail();
  (api.fetchCalendarEventDetail as jest.Mock)
    .mockReturnValueOnce(oldA.promise)
    .mockReturnValueOnce(oldB.promise)
    .mockReturnValueOnce(newA.promise);
  mockParams.set('eventId', '1');
  const { rerender } = render(<CalendarPlanner />);
  await screen.findByRole('dialog');
  mockParams = new URLSearchParams('view=agenda&eventId=2');
  rerender(<CalendarPlanner />);
  await waitFor(() => expect(api.fetchCalendarEventDetail).toHaveBeenCalledTimes(2));
  mockParams = new URLSearchParams('view=agenda&eventId=1');
  rerender(<CalendarPlanner />);
  await waitFor(() => expect(api.fetchCalendarEventDetail).toHaveBeenCalledTimes(3));
  await act(async () => {
    newA.resolve({ ...detail, title: 'Latest A' });
  });
  await screen.findByRole('dialog', { name: 'Latest A' });
  await act(async () => {
    oldA.resolve({ ...detail, title: 'Stale A' });
    oldB.reject(Object.assign(new Error('Old B denied'), { status: 403 }));
  });
  expect(screen.getByRole('dialog', { name: 'Latest A' })).toBeVisible();
  expect(screen.queryByText('Stale A')).toBeNull();
  expect(mockNotify).not.toHaveBeenCalled();
});

test.each(['product', 'workspace', 'user'] as const)(
  'changing %s clears a pending detail and its messages',
  async identity => {
    const pending = deferredDetail();
    (api.fetchCalendarEventDetail as jest.Mock).mockReturnValueOnce(pending.promise);
    const { rerender } = render(<CalendarPlanner />);
    fireEvent.click(await screen.findByRole('button', { name: /Planning review/ }));
    if (identity === 'product') mockCurrentProductId = 2;
    if (identity === 'workspace') mockCurrentAccountId = 2;
    if (identity === 'user') mockCurrentUserId = 8;
    rerender(<CalendarPlanner />);
    await act(async () => {
      pending.reject(new Error('Previous scope'));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(mockNotify).not.toHaveBeenCalled();
  },
);

test('consumes a deep link so a workspace remount cannot replay it', async () => {
  mockParams = new URLSearchParams('view=agenda&eventId=1&productId=1');
  const { rerender } = render(<CalendarPlanner />);
  await screen.findByRole('heading', { name: 'Planning review' });
  expect(api.fetchCalendarEventDetail).toHaveBeenCalledTimes(1);
  const calls = mockSetParams.mock.calls;
  const [canonicalParams, navigation] = calls[calls.length - 1] as [URLSearchParams, { replace: boolean }];
  expect(navigation.replace).toBe(true);
  expect(canonicalParams.has('eventId')).toBe(false);
  mockCurrentProductId = 2;
  mockParams = canonicalParams;
  rerender(<CalendarPlanner />);
  await waitFor(() =>
    expect(api.fetchCalendarEvents).toHaveBeenLastCalledWith(
      expect.objectContaining({ productId: 2 }),
      expect.any(AbortSignal),
    ),
  );
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(api.fetchCalendarEventDetail).toHaveBeenCalledTimes(1);

  mockParams = new URLSearchParams('view=agenda&eventId=1&productId=1');
  rerender(<CalendarPlanner />);
  expect(api.fetchCalendarEventDetail).toHaveBeenCalledTimes(1);
});

test('a realtime refresh cannot restore an event deleted during the refresh', async () => {
  await openPlannerEvent();
  const pending = deferredDetail();
  (api.fetchCalendarEventDetail as jest.Mock).mockReturnValueOnce(pending.promise);
  act(() => hubChange(1, 'updated'));
  await waitFor(() => expect(api.fetchCalendarEventDetail).toHaveBeenCalledTimes(2));
  act(() => hubChange(1, 'deleted'));
  await act(async () => {
    pending.resolve({ ...detail, title: 'Deleted event response' });
  });
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a rejected detail refresh clears old content and retries only that detail', async () => {
  await openPlannerEvent();
  (api.fetchCalendarEventDetail as jest.Mock).mockRejectedValueOnce(
    Object.assign(new Error('denied'), { status: 403 }),
  );
  act(() => hubChange(1, 'updated'));
  await screen.findByText(copy.eventAccessDenied);
  expect(screen.queryByRole('heading', { name: detail.title })).toBeNull();
  const reads = (api.fetchCalendarEvents as jest.Mock).mock.calls.length;
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: copy.retry }));
  await screen.findByRole('dialog', { name: detail.title });
  expect(api.fetchCalendarEvents).toHaveBeenCalledTimes(reads);
});

test('a note failure retains the draft, and a closed selection ignores a late note result', async () => {
  await openPlannerEvent();
  fireEvent.click(screen.getByText(copy.notes));
  fireEvent.change(screen.getByRole('textbox', { name: copy.notes }), { target: { value: 'Preserve this note' } });
  (api.saveEventNote as jest.Mock).mockRejectedValueOnce(new Error('offline'));
  fireEvent.click(screen.getByRole('button', { name: copy.addNote }));
  await within(screen.getByRole('dialog')).findByRole('alert');
  expect(screen.getByRole('textbox', { name: copy.notes })).toHaveValue('Preserve this note');
  let complete!: (value: { id: number }) => void;
  (api.saveEventNote as jest.Mock).mockReturnValueOnce(
    new Promise(resolve => {
      complete = resolve;
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: copy.addNote }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: copy.close }));
  await act(async () => {
    complete({ id: 1 });
  });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(mockNotify).not.toHaveBeenCalled();
  expect(api.fetchCalendarEventDetail).toHaveBeenCalledTimes(1);
});

test('changing period, view or filters rereads the three schedule resources only', async () => {
  render(<CalendarPlanner />);
  await screen.findByRole('button', { name: /Planning review/ });
  fireEvent.click(screen.getByRole('button', { name: copy.next }));
  await waitFor(() => expect(api.fetchCalendarEvents).toHaveBeenCalledTimes(2));
  for (const [view, label] of [
    ['month', copy.month],
    ['week', copy.week],
    ['day', copy.day],
  ]) {
    fireEvent.click(screen.getByRole('button', { name: label }));
    await waitFor(() =>
      expect(api.fetchCalendarEvents).toHaveBeenLastCalledWith(
        expect.objectContaining({ view }),
        expect.any(AbortSignal),
      ),
    );
    expect(screen.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true');
  }
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Planning' } });
  await waitFor(() =>
    expect(api.fetchCalendarAgenda).toHaveBeenLastCalledWith(
      expect.objectContaining({ search: 'Planning' }),
      expect.any(AbortSignal),
    ),
  );
  for (const read of [api.fetchCalendarEvents, api.fetchCalendarTasks, api.fetchCalendarAgenda])
    expect(read).toHaveBeenCalledTimes(6);
  expect(api.fetchCalendarInvitations).toHaveBeenCalledTimes(1);
  expect(api.fetchProductUsersForCalendar).toHaveBeenCalledTimes(1);
});

test('inbox failure does not hide the schedule, and inbox retry is isolated', async () => {
  (api.fetchCalendarInvitations as jest.Mock).mockRejectedValueOnce(new Error('offline'));
  render(<CalendarPlanner />);
  await screen.findByRole('button', { name: /Planning review/ });
  fireEvent.click(screen.getByRole('button', { name: copy.invitations }));
  await screen.findByText(copy.invitationLoadFailed);
  fireEvent.click(screen.getByRole('button', { name: copy.retry }));
  await screen.findByText(copy.invitationEmptyTitle);
  expect(api.fetchCalendarEvents).toHaveBeenCalledTimes(1);
  expect(api.fetchProductUsersForCalendar).toHaveBeenCalledTimes(1);
  expect(api.fetchCalendarInvitations).toHaveBeenCalledTimes(2);
});
