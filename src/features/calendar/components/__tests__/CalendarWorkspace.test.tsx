import userEvent from '@testing-library/user-event';
import React from 'react';
import { LanguageProvider } from '@/context/LanguageContext';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { buildCalendarCopy } from '../../utils/copy';
import { getMonthGridDays } from '../../utils/calendarHelpers';
import { groupCalendarItems } from '../../utils/scheduling';
import type { CalendarEventDetail, CalendarEventPayload, CalendarEventSummary, CalendarTaskItem } from '../../types';
import CalendarMonthGrid from '../CalendarMonthGrid';
import CalendarTimeGrid from '../CalendarTimeGrid';
import CalendarPlanModal from '../CalendarPlanModal';
import CalendarToolbar from '../CalendarToolbar';
import CalendarDetailModal from '../CalendarDetailModal';
import InvitationInbox from '../InvitationInbox';
import PlannerAgendaList from '../PlannerAgendaList';
import { fetchCalendarDepartments } from '../../api/calendarApi';
import { calendarClock } from '../../utils/scheduling';
// Fixtures use October 2026 dates; validation compares reminders with this pinned clock.
beforeAll(() => {
  calendarClock.now = () => new Date(2026, 8, 1);
});
afterAll(() => {
  calendarClock.now = () => new Date();
});

jest.mock('../../api/calendarApi', () => ({
  fetchCalendarDepartments: jest.fn().mockResolvedValue([{ id: 7, name: 'Platform' }]),
}));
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
const copy = buildCalendarCopy('en');
const day = new Date(2026, 9, 15);
const event: CalendarEventSummary = {
  id: 1,
  productId: 1,
  ownerUserId: 7,
  title: 'Design review',
  startDateTime: '2026-10-15T09:00:00',
  endDateTime: '2026-10-15T10:00:00',
  allDay: false,
  eventType: 'Meeting',
  visibility: 'Private',
  isOwner: true,
  isInvited: false,
  participantCount: 0,
  isTaskBacked: false,
};
const gridProps = () => ({
  theme: 'light' as const,
  copy,
  days: getMonthGridDays(day),
  anchorDate: day,
  itemsByDate: groupCalendarItems([event], [], getMonthGridDays(day)),
  selectedDate: day,
  onSelectDay: jest.fn(),
  onCreateEventDay: jest.fn(),
  onOpenEvent: jest.fn(),
  onOpenTask: jest.fn(),
});

it('keeps seven weekday columns and event clicks separate from day selection, including keyboard activation', () => {
  const props = gridProps();
  render(<CalendarMonthGrid {...props} />);
  expect(screen.getAllByRole('columnheader')).toHaveLength(7);
  const button = screen.getByRole('button', { name: /09:00.*Design review|9:00.*Design review/ });
  fireEvent.click(button);
  fireEvent.keyDown(button, { key: 'Enter' });
  expect(props.onOpenEvent).toHaveBeenCalledWith(1);
  expect(props.onSelectDay).not.toHaveBeenCalled();
  const dateButton = screen.getByRole('button', { name: 'Thursday, October 15, 2026' });
  fireEvent.keyDown(dateButton, { key: 'ArrowRight' });
  expect(screen.getByRole('button', { name: 'Friday, October 16, 2026' })).toHaveFocus();
});

it('uses true duration and distinct overlap lanes in the shared Day/Week grid', () => {
  const props = gridProps();
  const second = { ...event, id: 2, title: 'Parallel review' };
  const { container } = render(
    <CalendarTimeGrid {...props} days={[day]} itemsByDate={groupCalendarItems([event, second], [], [day])} />,
  );
  // Inspect rendered geometry and chronological DOM order.
  const events = container.querySelectorAll<HTMLElement>('.calendar-time-event');
  expect(events).toHaveLength(2);
  expect(events[0].style.top).toBe('540px');
  expect(events[0].style.height).toBe('60px');
  expect(events[0].style.left).not.toBe(events[1].style.left);
  // Inspect rendered geometry and chronological DOM order.
  expect(container.querySelector('.calendar-single-day')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${copy.createEvent}.* 0:00$`) }));
  expect(props.onCreateEventDay).toHaveBeenCalledWith(new Date(2026, 9, 15, 0), true);
});

it('keeps overflow reachable when the viewport reduces month cell capacity', () => {
  const original = global.ResizeObserver;
  let resize: ResizeObserverCallback = () => undefined;
  const disconnect = jest.fn();
  global.ResizeObserver = jest.fn().mockImplementation(callback => {
    resize = callback;
    return { observe: jest.fn(), disconnect };
  });
  try {
    const props = gridProps();
    const events = Array.from({ length: 6 }, (_, index) => ({ ...event, id: index + 1, title: `Review ${index + 1}` }));
    const { unmount } = render(
      <CalendarMonthGrid {...props} itemsByDate={groupCalendarItems(events, [], props.days)} />,
    );
    const cell = screen.getAllByRole('gridcell')[0];
    Object.defineProperty(cell, 'clientHeight', { value: 120 });
    act(() => resize([], {} as ResizeObserver));
    expect(screen.getAllByRole('button', { name: /09:00.*Review|9:00.*Review/ })).toHaveLength(2);
    userClickOverflow();
    expect(props.onSelectDay).toHaveBeenCalledWith(day);
    unmount();
    expect(disconnect).toHaveBeenCalled();
  } finally {
    global.ResizeObserver = original;
  }
  function userClickOverflow() {
    fireEvent.click(screen.getByRole('button', { name: '+4 more' }));
  }
});

it('groups busy all-day schedules without placing all-day items on the hourly timeline', () => {
  const props = gridProps();
  const events = Array.from({ length: 6 }, (_, index) => ({
    ...event,
    id: index + 1,
    title: `All-day ${index + 1}`,
    allDay: true,
  }));
  const { container } = render(
    <CalendarTimeGrid {...props} days={[day]} itemsByDate={groupCalendarItems(events, [], [day])} />,
  );
  // Inspect rendered geometry and chronological DOM order.
  expect(container.querySelectorAll('.calendar-event-chip')).toHaveLength(3);
  // Inspect rendered geometry and chronological DOM order.
  expect(container.querySelector('.calendar-time-event')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '+3 more' }));
  expect(props.onSelectDay).toHaveBeenCalledWith(day);
});

function PlanForm({
  initial = {},
  tasks = [],
}: {
  initial?: Partial<CalendarEventPayload>;
  tasks?: CalendarTaskItem[];
}) {
  const [form, setForm] = React.useState<CalendarEventPayload>({
    ...event,
    title: '',
    participantUserIds: [],
    ...initial,
  });
  return (
    <CalendarPlanModal
      theme="light"
      copy={copy}
      open
      onClose={jest.fn()}
      onSubmit={() => submit(form)}
      saving={false}
      editing={false}
      form={form}
      setForm={setForm}
      tasks={tasks}
      users={[
        { userId: 7, name: 'Ada Lovelace', email: 'ada@example.test' },
        { userId: 8, name: 'Grace Hopper' },
      ]}
      eventTypes={['Meeting', 'Focus']}
      visibilityOptions={['Private', 'Department']}
      priorityOptions={['Medium', 'High']}
      statusOptions={['Planned']}
    />
  );
}
const submit = jest.fn();
beforeEach(() => {
  submit.mockClear();
  (fetchCalendarDepartments as jest.Mock).mockResolvedValue([{ id: 7, name: 'Platform' }]);
});

it('provides inline errors and preserves participant selections while searching', async () => {
  render(
    <LanguageProvider initialLocale="en">
      <PlanForm />
    </LanguageProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: copy.createEvent }));
  expect(screen.getByRole('alert')).toHaveTextContent('Enter a title');
  expect(submit).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox', { name: /Title/ }), { target: { value: 'Team planning' } });
  fireEvent.click(screen.getByRole('button', { name: copy.invitePeople }));
  userEvent.click(await screen.findByRole('option', { name: /Ada Lovelace/ }));
  fireEvent.change(screen.getByRole('combobox', { name: copy.searchParticipants }), { target: { value: 'Grace' } });
  expect(screen.getByRole('button', { name: /Ada Lovelace/ })).toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox', { name: copy.searchParticipants }), { target: { value: '' } });
  expect(screen.getByRole('option', { name: /Ada Lovelace/ })).toHaveAttribute('aria-selected', 'true');
  fireEvent.click(screen.getByRole('button', { name: copy.createEvent }));
  expect(submit).toHaveBeenCalledTimes(1);
});

it('offers named department options without a raw numeric department field', async () => {
  jest.useFakeTimers();
  render(
    <LanguageProvider initialLocale="en">
      <PlanForm initial={{ visibility: 'Department', title: 'Department planning' }} />
    </LanguageProvider>,
  );
  fireEvent.click(screen.getByText(copy.advancedOptions));
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
  expect(screen.getByRole('option', { name: 'Platform' })).toHaveValue('7');
  expect(screen.queryByRole('spinbutton', { name: /Department/ })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox', { name: 'Target department' }), { target: { value: '7' } });
  fireEvent.click(screen.getByRole('button', { name: copy.createEvent }));
  expect(submit).toHaveBeenCalledTimes(1);
  jest.useRealTimers();
});

it('searches related tasks and preserves custom reminders and colors when advanced options close', async () => {
  render(
    <LanguageProvider initialLocale="en">
      <PlanForm
        initial={{ title: 'Planning', reminderMinutes: 37, color: '#123abc' }}
        tasks={[
          { id: 21, productId: 1, title: 'Deploy payments' },
          { id: 22, productId: 1, title: 'Review metrics' },
        ]}
      />
    </LanguageProvider>,
  );
  expect(screen.getByText(copy.advancedOptions).closest('details')).not.toHaveAttribute('open');
  fireEvent.click(screen.getByText(copy.advancedOptions));
  const task = screen.getByRole('combobox', { name: copy.formRelatedTask });
  fireEvent.change(task, { target: { value: 'payments' } });
  userEvent.click(await screen.findByRole('option', { name: 'Deploy payments' }));
  expect(task).toHaveValue('Deploy payments');
  expect(screen.getByRole('spinbutton', { name: copy.formReminder })).toHaveValue(37);
  fireEvent.click(screen.getByRole('button', { name: `${copy.formColor}: #7c3aed` }));
  fireEvent.click(screen.getByText(copy.advancedOptions));
  fireEvent.click(screen.getByRole('button', { name: copy.createEvent }));
  expect(submit).toHaveBeenCalledWith(
    expect.objectContaining({ relatedTaskId: 21, reminderMinutes: 37, color: '#7c3aed' }),
  );
});

it('keeps the modal open when Escape dismisses participants and then protects the changed draft', async () => {
  render(
    <LanguageProvider initialLocale="en">
      <PlanForm initial={{ title: 'Planning' }} />
    </LanguageProvider>,
  );
  userEvent.click(screen.getByRole('combobox', { name: copy.searchParticipants }));
  userEvent.click(await screen.findByRole('option', { name: /Ada Lovelace/ }));
  fireEvent.keyDown(screen.getByRole('combobox', { name: copy.searchParticipants }), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
  expect(screen.getByRole('dialog', { name: copy.createEvent })).toBeInTheDocument();
  expect(screen.queryByRole('dialog', { name: copy.unsavedTitle })).not.toBeInTheDocument();
  userEvent.keyboard('{esc}');
  expect(await screen.findByRole('dialog', { name: copy.unsavedTitle })).toBeInTheDocument();
});

it('keeps all-day wall times when toggled and reveals invalid hidden fields on submit', () => {
  render(
    <LanguageProvider initialLocale="en">
      <PlanForm initial={{ title: 'Planning', reminderMinutes: -1 }} />
    </LanguageProvider>,
  );
  fireEvent.click(screen.getByRole('checkbox', { name: copy.formAllDay }));
  fireEvent.click(screen.getByRole('checkbox', { name: copy.formAllDay }));
  fireEvent.click(screen.getByRole('button', { name: copy.createEvent }));
  expect(screen.getByRole('alert')).toHaveTextContent(copy.validationReminder);
  const reminder = screen.getByRole('spinbutton', { name: /Reminder/ });
  expect(reminder).toHaveAttribute('aria-invalid', 'true');
  fireEvent.change(reminder, { target: { value: '15' } });
  fireEvent.click(screen.getByRole('button', { name: copy.createEvent }));
  expect(submit).toHaveBeenCalledWith(
    expect.objectContaining({
      allDay: false,
      startDateTime: event.startDateTime,
      endDateTime: event.endDateTime,
      reminderMinutes: 15,
    }),
  );
});

it('hides secondary filters until expanded and keeps every source filter available', () => {
  const props = {
    copy,
    productName: 'Payments',
    rangeLabel: 'October 2026',
    view: 'month' as const,
    tab: 'calendar' as const,
    setView: jest.fn(),
    setTab: jest.fn(),
    onPrevious: jest.fn(),
    onNext: jest.fn(),
    onToday: jest.fn(),
    onCreate: jest.fn(),
    onRefresh: jest.fn(),
    search: '',
    setSearch: jest.fn(),
    filters: {
      search: '',
      status: '',
      priority: '',
      eventType: '',
      includeMyEvents: true,
      includeAssignedTasks: true,
      includeDepartmentEvents: true,
    },
    setFilters: jest.fn(),
    statuses: ['Planned'],
    priorities: ['High'],
    eventTypes: ['Meeting'],
    chips: [],
    onRemoveChip: jest.fn(),
    onClear: jest.fn(),
  };
  render(<CalendarToolbar {...props} />);
  expect(screen.getByRole('searchbox')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Filters/ }));
  expect(screen.getAllByRole('combobox')).toHaveLength(3);
  expect(screen.getAllByRole('checkbox')).toHaveLength(3);
  fireEvent.click(screen.getByRole('button', { name: copy.week }));
  expect(props.setView).toHaveBeenCalledWith('week');
});

it('respects event edit/delete permissions and uses only actual timeline events', () => {
  const selectedEvent: CalendarEventDetail = {
    ...event,
    canEdit: false,
    canDelete: false,
    participants: [],
    notes: [],
    reminders: [],
  };
  render(
    <CalendarDetailModal
      theme="dark"
      copy={copy}
      open
      onClose={jest.fn()}
      loading={false}
      selectedEvent={selectedEvent}
      selectedTask={null}
      noteDraft=""
      setNoteDraft={jest.fn()}
      onSaveNote={jest.fn()}
      onEdit={jest.fn()}
      onDelete={jest.fn()}
      onOpenTask={jest.fn()}
      onCopyMeetingLink={jest.fn()}
    />,
  );
  expect(screen.queryByRole('button', { name: copy.edit })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: copy.delete })).not.toBeInTheDocument();
  expect(screen.queryByText(copy.eventScheduled)).not.toBeInTheDocument();
  expect(screen.getByText(/Display timezone:/)).toHaveTextContent(Intl.DateTimeFormat().resolvedOptions().timeZone);
});

it('sorts agenda events chronologically before grouping', () => {
  const { container } = render(
    <PlannerAgendaList
      theme="light"
      copy={copy}
      items={[
        {
          source: 'event',
          id: 2,
          title: 'Later',
          startDateTime: '2026-10-16T12:00:00',
          allDay: false,
          type: 'Meeting',
          isTaskBacked: false,
        },
        {
          source: 'event',
          id: 1,
          title: 'Earlier',
          startDateTime: '2026-10-15T09:00:00',
          allDay: false,
          type: 'Meeting',
          isTaskBacked: false,
        },
      ]}
      onOpenItem={jest.fn()}
    />,
  );
  // Inspect rendered geometry and chronological DOM order.
  expect(container.querySelector('.calendar-agenda-row')).toHaveTextContent('Earlier');
});

it('keeps invitation response callbacks intact', () => {
  const onRespond = jest.fn();
  render(
    <InvitationInbox
      theme="light"
      copy={copy}
      items={[
        {
          eventId: 1,
          participantId: 7,
          invitationStatus: 'Pending',
          title: event.title,
          startDateTime: event.startDateTime,
          endDateTime: event.endDateTime,
          allDay: false,
          eventType: 'Meeting',
          visibility: 'Private',
        },
      ]}
      busyEventId={null}
      onRespond={onRespond}
      onOpenDetails={jest.fn()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: copy.accept }));
  expect(onRespond).toHaveBeenCalledWith(expect.objectContaining({ eventId: 1 }), 'Accepted');
});

it.each(['light', 'dark'] as const)(
  '%s agenda wraps long titles and renders both ends of an overnight event',
  theme => {
    const title = 'Uzun etkinlik başlığı / Long calendar event title without clipping';
    const { container } = render(
      <PlannerAgendaList
        theme={theme}
        copy={copy}
        items={[
          {
            source: 'event',
            id: 1,
            title,
            startDateTime: '2026-10-15T23:00:00',
            endDateTime: '2026-10-16T01:00:00',
            allDay: false,
            type: 'Meeting',
            status: 'Planned',
            isTaskBacked: false,
          },
        ]}
        onOpenItem={jest.fn()}
      />,
    );
    expect(screen.getByText(title)).toHaveClass('break-words');
    expect(container.querySelector('time[datetime="2026-10-15T23:00:00"]')).toHaveTextContent('11:00 PM');
    expect(container.querySelector('time[datetime="2026-10-16T01:00:00"]')).toHaveTextContent('01:00 AM');
    expect(container.querySelector('time[datetime="2026-10-16T01:00:00"]')).toHaveTextContent('16');
  },
);

it('event form asks before discarding a draft and cancel preserves the changed title', async () => {
  render(
    <LanguageProvider initialLocale="en">
      <PlanForm />
    </LanguageProvider>,
  );
  fireEvent.change(screen.getByRole('textbox', { name: /Title/ }), { target: { value: 'Keep calendar draft' } });
  fireEvent.click(screen.getByRole('button', { name: copy.close }));
  expect(screen.getByRole('dialog', { name: 'Unsaved changes' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByRole('textbox', { name: /Title/ })).toHaveValue('Keep calendar draft');
});

it('clips working-hour events to the visible range and restores the full timeline', () => {
  const props = gridProps();
  const early = {
    ...event,
    id: 2,
    title: 'Early handoff',
    startDateTime: '2026-10-15T07:30:00',
    endDateTime: '2026-10-15T08:30:00',
  };
  const late = {
    ...event,
    id: 3,
    title: 'Late review',
    startDateTime: '2026-10-15T20:00:00',
    endDateTime: '2026-10-15T21:00:00',
  };
  const { container } = render(
    <CalendarTimeGrid {...props} days={[day]} itemsByDate={groupCalendarItems([event, early, late], [], [day])} />,
  );
  fireEvent.click(screen.getByRole('checkbox', { name: /Working hours/ }));
  expect(screen.queryByRole('button', { name: /Late review/ })).not.toBeInTheDocument();
  const clipped = screen.getByRole('button', { name: /Early handoff/ });
  expect(clipped).toHaveStyle({ top: '0px', height: '30px' });
  expect(screen.getByRole('button', { name: /Design review/ })).toHaveStyle({ top: '60px' });
  expect(container.querySelector('.calendar-time-day')).toHaveStyle({ height: '660px' });
  fireEvent.click(screen.getByRole('checkbox', { name: /Working hours/ }));
  expect(screen.getByRole('button', { name: /Late review/ })).toBeInTheDocument();
});
