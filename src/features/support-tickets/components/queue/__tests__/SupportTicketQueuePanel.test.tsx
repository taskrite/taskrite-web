import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import SupportTicketQueuePanel from '../SupportTicketQueuePanel';
import type { SupportTicket, TicketScope, TicketSortKey } from '@/features/support-tickets/types';

jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});

const ticket: SupportTicket = {
  id: 42,
  title: 'Cannot access workspace',
  description: 'Access request',
  status: 'open',
  priority: 'high',
  fromDepartment: 'Sales',
  toDepartment: 'IT',
  createdBy: { id: 1, name: 'Deniz', department: 'Sales' },
  createdAt: '2026-10-01T09:00:00Z',
  updatedAt: '2026-10-02T10:00:00Z',
  responses: [],
  attachments: [],
};

function QueueHarness({
  directory = false,
  totalCountKnown = true,
  loadFailed = false,
  extra = {},
}: {
  directory?: boolean;
  totalCountKnown?: boolean;
  loadFailed?: boolean;
  extra?: Record<string, unknown>;
}) {
  const [activeTab, setActiveTab] = React.useState<TicketScope>('all-tickets');
  const [filterStatuses, setFilterStatuses] = React.useState<SupportTicket['status'][]>([]);
  const [filterPriority, setFilterPriority] = React.useState('all');
  const [queueSort, setQueueSort] = React.useState<TicketSortKey>('recently-updated');
  const [searchTerm, setSearchTerm] = React.useState('');
  return (
    <SupportTicketQueuePanel
      variant={directory ? 'directory' : 'queue'}
      totalCountKnown={totalCountKnown}
      loadFailed={loadFailed}
      activeTab={activeTab}
      fetchTicketDetail={async () => undefined}
      filterPriority={filterPriority}
      filterStatuses={filterStatuses}
      filteredTickets={[ticket]}
      formatDateTime={() => 'Yesterday'}
      getSlaLabel={() => 'On track'}
      getSlaTone={() => 'info'}
      isDark={false}
      loading={false}
      locale="en"
      queueDisplayCount={18}
      queuePage={1}
      queueSort={queueSort}
      queueTotalPages={2}
      searchTerm={searchTerm}
      selectedTicket={null}
      setActiveTab={setActiveTab}
      setFilterPriority={setFilterPriority}
      setFilterStatuses={setFilterStatuses}
      setQueuePage={() => undefined}
      setQueueSort={setQueueSort}
      setSearchTerm={setSearchTerm}
      setShowNewTicketModal={() => undefined}
      statusInfo={{
        open: { label: 'Open', color: '', bg: '' },
        'in-progress': { label: 'In progress', color: '', bg: '' },
        resolved: { label: 'Resolved', color: '', bg: '' },
        closed: { label: 'Closed', color: '', bg: '' },
      }}
      t={key => key}
      tickets={[ticket]}
      visibleTickets={[ticket]}
      {...extra}
    />
  );
}

test('shows API total and the real department route in a compact queue item', () => {
  render(<QueueHarness />);
  expect(screen.getByText('18 requests')).toBeInTheDocument();
  expect(screen.getByText('Cannot access workspace')).toBeInTheDocument();
  expect(screen.getByText('Sales')).toBeInTheDocument();
  expect(screen.getByText('IT')).toBeInTheDocument();
  expect(screen.queryByText('On track')).not.toBeInTheDocument();
});

test('keeps secondary queues and advanced filters accessible', () => {
  render(<QueueHarness />);
  fireEvent.click(screen.getByRole('button', { name: 'More queues' }));
  fireEvent.click(screen.getByRole('button', { name: 'Created by me' }));
  expect(screen.getByRole('button', { name: 'Created by me' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Advanced filters' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Open' }));
  expect(screen.getByRole('checkbox', { name: 'Open' })).toBeChecked();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'SUP-42' } });
  expect(screen.getByRole('searchbox')).toHaveValue('SUP-42');
});

test('shows and clears the active search in the queue filter summary', () => {
  render(<QueueHarness />);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'SUP-42' } });
  expect(screen.getByText('Search: SUP-42')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'supportTickets.filter.clearFilters' }));
  expect(screen.getByRole('searchbox')).toHaveValue('');
});

test('distinguishes a filtered server total from the rows on the current page', () => {
  const { rerender } = render(<QueueHarness directory />);
  expect(screen.getByText('1 on this page · 18 matching')).toBeInTheDocument();
  rerender(<QueueHarness directory totalCountKnown={false} />);
  expect(screen.getByText('1 on this page · total unavailable')).toBeInTheDocument();
  expect(screen.queryByText('1 on this page · 18 matching')).not.toBeInTheDocument();
});

test('Escape dismisses advanced filters and restores focus to the trigger', () => {
  render(<QueueHarness />);
  const trigger = screen.getByRole('button', { name: 'Advanced filters' });
  fireEvent.click(trigger);
  const status = screen.getByRole('checkbox', { name: 'Open' });
  status.focus();
  fireEvent.keyDown(status, { key: 'Escape' });
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('a failed queue request does not announce a result count or display stale rows', () => {
  render(<QueueHarness directory loadFailed />);
  expect(screen.getByText('supportWorkspace.queueUnavailable')).toBeInTheDocument();
  expect(screen.queryByText('1 on this page · 18 matching')).not.toBeInTheDocument();
  expect(screen.queryByText('Cannot access workspace')).not.toBeInTheDocument();
});

test('directory toolbar shows ownership views, visible filters and removable chips', () => {
  localStorage.removeItem('taskrite.support.tableDensity');
  render(<QueueHarness directory />);
  const views = screen.getByRole('group', { name: 'Queue views' });
  expect(views.querySelectorAll('button')).toHaveLength(5);
  expect(within(views).getByRole('button', { name: 'Created by me' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'More queues' })).not.toBeInTheDocument();

  const status = screen.getByRole('button', { name: 'Status' });
  fireEvent.click(status);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Open' }));
  fireEvent.keyDown(screen.getByRole('checkbox', { name: 'Open' }), { key: 'Escape' });
  expect(status).toHaveFocus();
  expect(status).toHaveAttribute('aria-expanded', 'false');

  fireEvent.change(screen.getByRole('combobox', { name: 'Priority' }), { target: { value: 'high' } });
  const chips = screen.getByRole('group', { name: 'Active filters' });
  expect(chips).toHaveTextContent('Open');
  expect(chips).toHaveTextContent('Priority: High');
  fireEvent.click(screen.getByRole('button', { name: 'Remove filter: Priority: High' }));
  expect(screen.getByRole('combobox', { name: 'Priority' })).toHaveValue('all');

  const density = screen.getByRole('button', { name: 'Compact rows' });
  fireEvent.click(density);
  expect(density).toHaveAttribute('aria-pressed', 'true');
  expect(localStorage.getItem('taskrite.support.tableDensity')).toBe('compact');
});

test('open-for column ages unresolved requests and leaves resolved ones blank', () => {
  const { ticketAge } = jest.requireActual('../SupportTicketDirectoryTable');
  const now = Date.parse('2026-11-20T12:00:00Z');
  expect(ticketAge({ status: 'open', createdAt: '2026-11-20T11:30:00Z' }, 'en', now).label).toBe('< 1 h');
  expect(ticketAge({ status: 'open', createdAt: '2026-11-19T12:00:00Z' }, 'tr', now).label).toBe('24 sa');
  expect(ticketAge({ status: 'in-progress', createdAt: '2026-11-16T12:00:00Z' }, 'en', now)).toEqual({
    label: '4 d',
    tone: 'warning',
  });
  expect(ticketAge({ status: 'open', createdAt: '2026-11-10T12:00:00Z' }, 'en', now).tone).toBe('danger');
  expect(ticketAge({ status: 'resolved', createdAt: '2026-11-10T12:00:00Z' }, 'en', now)).toBeNull();
});

test('list shortcuts move between rows, preview the focused one and jump to search', () => {
  const second = { ...ticket, id: 43, title: 'VPN drops every hour' };
  const onPreview = jest.fn();
  const { MemoryRouter } = jest.requireActual('react-router');
  render(
    <MemoryRouter>
      <QueueHarness
        directory
        extra={{
          detailHref: (id: number) => `/crm/support-tickets/${id}`,
          onPreview,
          onNavigate: () => undefined,
          visibleTickets: [ticket, second],
        }}
      />
    </MemoryRouter>,
  );
  const links = () => Array.from(document.querySelectorAll<HTMLAnchorElement>('.ticket-title-link'));
  fireEvent.keyDown(document.body, { key: 'j' });
  expect(links()[0]).toHaveFocus();
  fireEvent.keyDown(links()[0], { key: 'j' });
  expect(links()[1]).toHaveFocus();
  fireEvent.keyDown(links()[1], { key: 'k' });
  expect(links()[0]).toHaveFocus();
  fireEvent.keyDown(links()[0], { key: 'p' });
  expect(onPreview).toHaveBeenCalledWith(42);
  fireEvent.keyDown(links()[0], { key: '/' });
  const search = screen.getByRole('searchbox');
  expect(search).toHaveFocus();
  fireEvent.keyDown(search, { key: 'j' });
  expect(search).toHaveFocus();
  fireEvent.keyDown(document.body, { key: 'j', ctrlKey: true });
  expect(search).toHaveFocus();
});

test('held-back realtime changes are announced with a way to show them', () => {
  const onShowChanges = jest.fn();
  const { rerender } = render(<QueueHarness directory extra={{ pendingChanges: 0, onShowChanges }} />);
  expect(screen.queryByText(/new change/)).not.toBeInTheDocument();
  rerender(<QueueHarness directory extra={{ pendingChanges: 3, onShowChanges }} />);
  expect(screen.getByRole('status')).toHaveTextContent('3 new changes in the queue');
  fireEvent.click(screen.getByRole('button', { name: 'Show' }));
  expect(onShowChanges).toHaveBeenCalledTimes(1);
});
