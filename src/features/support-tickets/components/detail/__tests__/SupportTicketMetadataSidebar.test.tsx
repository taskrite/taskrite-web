import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import SupportTicketMetadataSidebar from '../SupportTicketMetadataSidebar';
import { getT } from '@/i18n';

jest.mock('@/components/ui/UserAvatar', () => () => null);
jest.mock('react-router-dom', () => ({
  Link: ({ to, children, ...props }: { to: string; children?: React.ReactNode }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));
const mockApi = { history: jest.fn(), followers: jest.fn(), follow: jest.fn() };
jest.mock('@/features/support-tickets/api/supportTicketApi', () => ({
  fetchRequesterHistory: (...args: unknown[]) => mockApi.history(...args),
  fetchTicketFollowers: (...args: unknown[]) => mockApi.followers(...args),
  setTicketFollowing: (...args: unknown[]) => mockApi.follow(...args),
}));
beforeEach(() => {
  mockApi.history.mockReset().mockResolvedValue({ requesterId: 7, totalCount: 0, openCount: 0, recent: [] });
  mockApi.followers.mockReset().mockResolvedValue({ available: false, isFollowing: false, followers: [] });
  mockApi.follow.mockReset();
});

const props: React.ComponentProps<typeof SupportTicketMetadataSidebar> = {
  assigneeMenuRef: { current: null },
  assigneeOptions: [],
  formatAbsoluteDateTime: String,
  formatDateTime: String,
  formatSlaMinutes: String,
  getDepartmentIdFromValue: () => null,
  getSlaLabel: () => '',
  getSlaTone: () => 'neutral',
  handleAssigneeChange: jest.fn(),
  handleStatusChange: jest.fn(),
  isDark: false,
  canAssignSupportTickets: false,
  canAccessTaskBoard: false,
  loadingAssignees: false,
  locale: 'en',
  nativeOptionStyle: {},
  nativeSelectThemeStyle: {},
  openConvertTaskModal: jest.fn(),
  priorityChip: () => '',
  priorityInfo: { medium: { label: 'Medium', color: '', icon: '' } },
  queueMetaChip: () => null,
  selectedTicket: {
    id: 1,
    title: 'Ticket',
    status: 'open',
    priority: 'medium',
    createdBy: { id: 7, name: 'Ada' },
    linkedTasks: [{ id: 12, title: 'Private linked task' }],
  } as any,
  setShowAssigneeMenu: jest.fn(),
  showAssigneeMenu: false,
  statusInfo: Object.fromEntries(
    ['open', 'in-progress', 'resolved', 'closed'].map(status => [status, { label: status, color: '', bg: '' }]),
  ),
  statusSelectStyle: () => '',
  t: key => String(key),
};

test('restricted ticket reader cannot see task title or conversion action, even with stale metadata', () => {
  render(<SupportTicketMetadataSidebar {...props} />);
  expect(screen.queryByText('Private linked task')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /convert.*task/i })).not.toBeInTheDocument();
});

test('authorized reader sees only links supplied by the backend', () => {
  render(<SupportTicketMetadataSidebar {...props} canAccessTaskBoard />);
  expect(screen.getByText(/Private linked task/)).toBeInTheDocument();
});

test('shows readable task number, title, workflow status, assignee and existing detail link', () => {
  render(
    <SupportTicketMetadataSidebar
      {...props}
      t={getT('en')}
      canAccessTaskBoard
      selectedTicket={{
        ...props.selectedTicket,
        linkedTasks: [{ id: 12, title: 'Review integration', status: 'In review', assignee: 'Ada' }],
      }}
    />,
  );
  expect(screen.getByRole('link', { name: /TR-12 Review integration/ })).toHaveAttribute(
    'href',
    '/crm/task-management?taskId=12',
  );
  expect(screen.getByText(`${getT('en')('supportTickets.sidebar.status')}: In review`)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /TR-12 Review integration/ })).toHaveTextContent('Ada');
});

const people = Array.from({ length: 7 }, (_, index) => ({
  id: index + 1,
  userId: index + 20,
  name: ['Deniz', 'Ece', 'Gökhan', 'Işıl', 'Mert', 'Selin', 'Ömer'][index],
  email: '',
}));

test('assignee menu can be searched (accents ignored) and offers Assign to me', () => {
  const onAssign = jest.fn();
  const { rerender } = render(
    <SupportTicketMetadataSidebar
      {...props}
      canAssignSupportTickets
      assigneeOptions={people}
      currentUserId={22}
      getDepartmentIdFromValue={() => 4}
      handleAssigneeChange={onAssign}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Assign to me' }));
  expect(onAssign).toHaveBeenCalledWith(22);
  rerender(
    <SupportTicketMetadataSidebar
      {...props}
      canAssignSupportTickets
      assigneeOptions={people}
      currentUserId={22}
      getDepartmentIdFromValue={() => 4}
      handleAssigneeChange={onAssign}
      showAssigneeMenu
    />,
  );
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search people' }), { target: { value: 'gokhan' } });
  expect(screen.getByRole('button', { name: /Gökhan/ })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Deniz/ })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search people' }), { target: { value: 'zzz' } });
  expect(screen.getByText('No matching people')).toBeInTheDocument();
});

test('shows the requester history and lets the reader follow the request', async () => {
  mockApi.history.mockResolvedValue({
    requesterId: 7,
    totalCount: 3,
    openCount: 1,
    recent: [{ id: 40, title: 'VPN keeps dropping', status: 'open', priority: 'high', createdAt: '' }],
  });
  mockApi.followers.mockResolvedValue({
    available: true,
    isFollowing: false,
    followers: [{ userId: 31, name: 'Ece' }],
  });
  mockApi.follow.mockResolvedValue({
    available: true,
    isFollowing: true,
    followers: [
      { userId: 31, name: 'Ece' },
      { userId: 22, name: 'Selin' },
    ],
  });
  render(<SupportTicketMetadataSidebar {...props} productId={3} currentUserId={22} />);
  expect(await screen.findByText('3 other · 1 open')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /SUP-40 VPN keeps dropping/ })).toHaveAttribute(
    'href',
    '/crm/support-tickets/40',
  );
  expect(mockApi.history).toHaveBeenCalledWith(3, 1, expect.anything());
  const follow = await screen.findByRole('button', { name: 'Follow' });
  expect(follow).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(follow);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Unfollow' })).toHaveAttribute('aria-pressed', 'true'));
  expect(mockApi.follow).toHaveBeenCalledWith(3, 1, true);
  expect(screen.getByText('Selin')).toBeInTheDocument();
});

test('hides followers when the API does not offer them yet', async () => {
  render(<SupportTicketMetadataSidebar {...props} productId={3} />);
  expect(await screen.findByText('No other requests from this person.')).toBeInTheDocument();
  await waitFor(() => expect(screen.queryByText('Followers')).not.toBeInTheDocument());
});
