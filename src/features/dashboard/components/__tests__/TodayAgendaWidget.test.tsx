import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TodayAgendaWidget } from '../TodayAgendaWidget';
import { fetchCalendarAgenda, fetchCalendarInvitations } from '@/features/calendar/api/calendarApi';

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  Link: ({ to, children, ...props }: { to: string; children?: React.ReactNode }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));
jest.mock('@/features/calendar/api/calendarApi', () => ({
  fetchCalendarAgenda: jest.fn(),
  fetchCalendarInvitations: jest.fn(),
}));
const agenda = fetchCalendarAgenda as jest.Mock,
  invitations = fetchCalendarInvitations as jest.Mock;

const at = (hour: number) => {
  const value = new Date();
  value.setHours(hour, 0, 0, 0);
  return value.toISOString();
};
const future = new Date(Date.now() + 86_400_000).toISOString();

beforeEach(() => {
  agenda.mockReset();
  invitations.mockReset();
  mockNavigate.mockClear();
});

test('lists all-day items first, then by start time, and links to the event and task', async () => {
  agenda.mockResolvedValue([
    {
      source: 'event',
      id: 7,
      title: 'Design review',
      startDateTime: at(15),
      endDateTime: at(16),
      allDay: false,
      type: 'meeting',
      isTaskBacked: false,
    },
    {
      source: 'task',
      id: 41,
      title: 'Ship release notes',
      startDateTime: at(0),
      allDay: true,
      type: 'task',
      isTaskBacked: true,
    },
    {
      source: 'event',
      id: 8,
      title: 'Stand-up',
      startDateTime: at(9),
      endDateTime: at(9),
      allDay: false,
      type: 'meeting',
      isTaskBacked: false,
    },
  ]);
  invitations.mockResolvedValue([
    { eventId: 1, invitationStatus: 'Pending', endDateTime: future },
    { eventId: 2, invitationStatus: 'Pending', endDateTime: future },
    { eventId: 3, invitationStatus: 'Accepted', endDateTime: future },
  ]);
  const onOpenTask = jest.fn();
  render(<TodayAgendaWidget locale="en" productId={3} canOpenCalendar onOpenTask={onOpenTask} />);
  const rows = await screen.findAllByRole('listitem');
  expect(rows.map(row => row.querySelector('strong')?.textContent)).toEqual([
    'Ship release notes',
    'Stand-up',
    'Design review',
  ]);
  expect(screen.getByText('2 invitations waiting for your reply')).toBeInTheDocument();
  expect(agenda.mock.calls[0][0]).toEqual(
    expect.objectContaining({ productId: 3, includeMyEvents: true, includeAssignedTasks: true }),
  );
  fireEvent.click(screen.getByRole('button', { name: /Design review/ }));
  expect(mockNavigate).toHaveBeenCalledWith('/crm/calendar?eventId=7');
  fireEvent.click(screen.getByRole('button', { name: /Ship release notes/ }));
  expect(onOpenTask).toHaveBeenCalledWith('41');
});

test('shows a calm empty state and a retry after a failure', async () => {
  agenda.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([]);
  invitations.mockResolvedValue([]);
  render(<TodayAgendaWidget locale="en" productId={3} canOpenCalendar />);
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('Nothing planned for today')).toBeInTheDocument();
  expect(agenda).toHaveBeenCalledTimes(2);
});

test('does not call the calendar when the user cannot open it', async () => {
  render(<TodayAgendaWidget locale="tr" productId={3} canOpenCalendar={false} />);
  await waitFor(() => expect(screen.getByText('Bugün için planlanmış bir şey yok')).toBeInTheDocument());
  expect(agenda).not.toHaveBeenCalled();
});
