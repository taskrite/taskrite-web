import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ActiveSprintWidget } from '../ActiveSprintWidget';
import { PersonalTaskWidget } from '../PersonalTaskWidget';
import { PersonalWorkSummary } from '../PersonalWorkSummary';
import { buildDashboardCopy } from '../../utils/dashboardCopy';
import type { DashboardData } from '../../types';
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  Link: ({ to, children, ...props }: any) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));
beforeEach(() => mockNavigate.mockClear());
const data = {
  personalWork: { open: 12, overdue: 2, dueToday: 1, upcoming: 4, highPriority: 3, completedInPeriod: 5 },
  myTasks: [
    {
      id: 'TASK-9',
      title: 'Assigned synthetic task',
      priority: 'critical',
      status: 'todo',
      column: 'Planned',
      dueDate: null,
    },
  ],
} as DashboardData;
test.each(['tr', 'en'] as const)(
  'assigned list opens existing drawer, offers bounded tasks and filtered navigation: %s',
  locale => {
    const open = jest.fn();
    render(
      <PersonalTaskWidget
        data={data}
        locale={locale}
        theme="light"
        copy={buildDashboardCopy(locale)}
        height={380}
        productName="Synthetic product"
        onOpenTasks={jest.fn()}
        onOpenTask={open}
      />,
    );
    expect(screen.getByRole('heading', { name: locale === 'tr' ? 'Önceliklerim' : 'My Focus' })).toBeInTheDocument();
    expect(screen.getByText('TR-9')).toBeInTheDocument();
    expect(screen.getByText('Planned · Synthetic product')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Assigned synthetic task/ }));
    expect(open).toHaveBeenCalledWith('TASK-9');
    const filters = screen.getAllByRole('link').map(link => link.getAttribute('href'));
    expect(filters).toEqual(
      ['open', 'overdue', 'today', 'upcoming', 'high'].map(focus => `/crm/task-management?dashboardFocus=${focus}`),
    );
    expect(screen.getByRole('button', { name: locale === 'tr' ? 'Görevler' : 'Tasks' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  },
);
test('personal summary distinguishes snapshots from selected-period completions', () => {
  render(<PersonalWorkSummary data={data} locale="en" columns={4} />);
  expect(screen.getByRole('link', { name: /Overdue 2/ })).toHaveAttribute(
    'href',
    '/crm/task-management?dashboardFocus=overdue',
  );
  expect(screen.getByText('Completed in period')).toBeInTheDocument();
  expect(screen.getByText('Completed in the selected date range')).toBeInTheDocument();
  expect(screen.getAllByRole('link')).toHaveLength(3);
});
test('all completed tasks leave the open preview empty and keep period completions', () => {
  const completed = {
    ...data,
    personalWork: { open: 0, overdue: 0, dueToday: 0, upcoming: 0, highPriority: 0, completedInPeriod: 5 },
    myTasks: [],
  };
  render(
    <>
      <PersonalWorkSummary data={completed} locale="en" columns={4} />
      <PersonalTaskWidget
        data={completed}
        locale="en"
        theme="dark"
        copy={buildDashboardCopy('en')}
        height={180}
        onOpenTasks={jest.fn()}
        onOpenTask={jest.fn()}
      />
    </>,
  );
  expect(screen.getByText('No open tasks assigned to you')).toBeInTheDocument();
  // A zero card would open an empty list: it stays plain text without the open arrow.
  expect(screen.queryByRole('link', { name: /Open 0 Current open assignments/ })).not.toBeInTheDocument();
  expect(screen.getByText('Current open assignments')).toBeInTheDocument();
  expect(screen.getByText('Completed in period').parentElement).toHaveTextContent('5');
});
test('active sprint uses actual counts, shows unavailable separately from empty, and routes to real sprint', () => {
  const { rerender } = render(
    <ActiveSprintWidget data={{ sprintDataAvailable: false } as DashboardData} locale="en" theme="dark" />,
  );
  expect(screen.getByText('Sprint data is unavailable in this workspace.')).toBeInTheDocument();
  rerender(
    <ActiveSprintWidget
      data={{ sprintDataAvailable: true, activeSprints: [] } as unknown as DashboardData}
      locale="en"
      theme="dark"
    />,
  );
  expect(screen.getByText('No active sprint')).toBeInTheDocument();
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  rerender(
    <ActiveSprintWidget
      data={
        {
          sprintDataAvailable: true,
          activeSprints: [{ id: 9, name: 'Synthetic sprint', totalTasks: 8, completedTasks: 3, remainingDays: 2 }],
        } as DashboardData
      }
      locale="en"
      theme="dark"
    />,
  );
  expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '38');
  fireEvent.click(screen.getByRole('button', { name: 'Synthetic sprint' }));
  expect(mockNavigate).toHaveBeenCalledWith('/crm/task-backlog?tab=sprints&section=sprint-9');
});

test('KPI cards stay calm at zero and only flag overdue or due-today work that needs action', () => {
  const { container, rerender } = render(<PersonalWorkSummary data={data} locale="tr" columns={4} />);
  const card = (key: string) =>
    container.querySelector(`[href$="dashboardFocus=${key}"]`) ?? container.querySelector('div.de-personal-kpi');
  expect(card('overdue')).toHaveAttribute('data-alert', 'true');
  expect(card('today')).toHaveAttribute('data-alert', 'true');
  expect(card('open')).not.toHaveAttribute('data-alert');
  expect(screen.getAllByText('İlgi bekliyor')).toHaveLength(2);
  rerender(
    <PersonalWorkSummary
      data={{ ...data, personalWork: { ...data.personalWork!, overdue: 0, dueToday: 0 } }}
      locale="tr"
      columns={4}
    />,
  );
  expect(card('overdue')).toHaveAttribute('data-zero', 'true');
  expect(card('overdue')).not.toHaveAttribute('data-alert');
  expect(screen.queryByText('İlgi bekliyor')).toBeNull();
});
