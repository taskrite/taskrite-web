import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { RoleKpiStrip } from '../RoleKpiStrip';
import { TeamWeeklyWidget } from '../TeamWeeklyWidget';
import { dashboardRole } from '../../utils/dashboardRole';
import { CompactRecentActivity } from '../CompactRecentActivity';
import { buildDashboardCopy } from '../../utils/dashboardCopy';
import type { DashboardData } from '../../types';

jest.mock('react-router-dom', () => ({ useNavigate: () => jest.fn() }));

beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

const base = {
  capabilities: [],
  recentActivities: [],
  weeklyProgressData: [],
  teamPerformanceData: [],
  openTasks: [],
  supportTickets: [],
  taskStatusData: [],
} as unknown as DashboardData;

test('role follows the capabilities the server granted', () => {
  expect(dashboardRole(['dashboard.tasks.view', 'dashboard.team.view'], new Set())).toBe('manager');
  expect(dashboardRole(['dashboard.tasks.view', 'dashboard.support.view'], new Set())).toBe('developer');
  expect(dashboardRole(['dashboard.support.view'], new Set(['my-work']))).toBe('support');
  expect(dashboardRole(undefined, new Set(['my-work']))).toBe('developer');
});

test('support KPIs show SLA and first response only when they were measured', () => {
  const data = {
    ...base,
    openSupportTickets: 18,
    criticalTickets: 3,
    attentionSummary: { unassignedTickets: 4 },
    slaObservationCount: 0,
    slaComplianceRate: 0,
    averageFirstResponseMinutes: 42,
    firstResponseObservationCount: 7,
  } as DashboardData;
  render(<RoleKpiStrip userRole="support" data={data} locale="tr" onOpenTasks={jest.fn()} onOpenSupport={jest.fn()} />);
  const sla = screen.getByText('SLA uyumu').closest('.de-role-kpi') as HTMLElement;
  expect(within(sla).getByText('—')).toBeInTheDocument();
  const response = screen.getByText('Ort. ilk yanıt').closest('.de-role-kpi') as HTMLElement;
  expect(within(response).getByText('42 dk')).toBeInTheDocument();
  expect(within(response).getByText('7 talepte ölçüldü')).toBeInTheDocument();
  expect(screen.queryByText('Açık işlerim')).not.toBeInTheDocument();
});

test('weekly team statistics compare the selected week with the one before and list members', () => {
  const data = {
    ...base,
    teamWeekly: {
      weeks: [
        { weekStart: '2026-11-02', completedTasks: 1, resolvedTickets: 0 },
        { weekStart: '2026-11-09', completedTasks: 2, resolvedTickets: 1 },
        { weekStart: '2026-11-16', completedTasks: 0, resolvedTickets: 0 },
        { weekStart: '2026-11-23', completedTasks: 3, resolvedTickets: 2 },
        { weekStart: '2026-11-30', completedTasks: 5, resolvedTickets: 4 },
        { weekStart: '2026-12-07', completedTasks: 8, resolvedTickets: 3 },
      ],
      members: [{ name: 'Elif Kaya', completedTasks: 5, resolvedTickets: 0 }],
      averageResolutionMinutes: 150,
    },
  } as DashboardData;
  render(<TeamWeeklyWidget data={data} theme="light" locale="tr" width={900} />);
  const tasks = screen.getAllByText('Tamamlanan görevler')[0].closest('div') as HTMLElement;
  expect(within(tasks).getByText('8')).toBeInTheDocument();
  expect(within(tasks).getByText('Önceki haftaya göre +3')).toBeInTheDocument();
  expect(screen.getByText('2,5 sa')).toBeInTheDocument();
  expect(screen.getByRole('row', { name: /Elif Kaya/ })).toBeInTheDocument();
});

test('weekly team statistics show an empty state without completions', () => {
  render(
    <TeamWeeklyWidget
      data={
        {
          ...base,
          teamWeekly: { weeks: [{ weekStart: '2026-12-07', completedTasks: 0, resolvedTickets: 0 }], members: [] },
        } as DashboardData
      }
      theme="dark"
      locale="en"
      width={400}
    />,
  );
  expect(screen.getByText('No completed tasks or resolved requests in the last 6 weeks.')).toBeInTheDocument();
});

test.each([
  ['self', 'Son aktivitelerim', 'Siz · Durum alanını güncelledi → Done'],
  ['department', 'Departman aktivitesi', 'Siz · Durum alanını güncelledi → Done'],
] as const)('activity title follows the %s scope', (scope, title, line) => {
  const data = {
    ...base,
    activityScope: scope,
    recentActivities: [
      {
        id: 'task-1',
        type: 'task',
        title: 'Login hatası',
        user: 'UI Review',
        isSelf: true,
        action: 'Field Updated',
        field: 'Status',
        value: 'Done',
        occurredAt: '2026-12-08T10:00:00Z',
        sourceId: '1',
      },
    ],
  } as DashboardData;
  render(
    <CompactRecentActivity
      theme="light"
      locale="tr"
      copy={buildDashboardCopy('tr')}
      data={data}
      showTaskMetrics
      showSupport
    />,
  );
  expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
  expect(screen.getByText(line)).toBeInTheDocument();
});
