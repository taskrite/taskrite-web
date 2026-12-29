import { buildDashboardViewModel } from '../dashboardViewModel';

describe('buildDashboardViewModel', () => {
  it('builds localized task status labels and attention items from dashboard data', () => {
    const viewModel = buildDashboardViewModel({
      dashboardData: {
        totalTasks: 3,
        completedTasks: 1,
        totalHours: 12,
        teamMembers: 2,
        openSupportTickets: 1,
        weeklyTotalTasks: 4,
        weeklyCompletedTasks: 2,
        weeklyInProgressTasks: 1,
        weeklyPendingTasks: 1,
        totalTodos: 5,
        completedTodos: 2,
        openIssues: 1,
        completionRate: 75,
        taskStatusData: [{ name: 'In Progress', value: 1, color: '#3b82f6' }],
        weeklyProgressData: [{ day: 'Mon', completed: 1, created: 2 }],
        teamPerformanceData: [],
        recentActivities: [],
        openTasks: [
          {
            id: '100',
            title: 'Critical task',
            priority: 'critical',
            assignee: 'Ada',
            dueDate: 'overdue',
            column: 'In Progress',
          },
        ],
        supportTickets: [
          {
            id: '200',
            title: 'Unassigned ticket',
            status: 'open',
            priority: 'high',
            customerName: 'A',
            createdDate: '2024-01-01',
            slaStatus: 'at-risk',
          },
        ],
        criticalTickets: 1,
        averageResponseTime: 1,
        taskCompletionRate: 75,
        ticketResolutionRate: 60,
        slaComplianceRate: 90,
        avgTaskCompletionTimeMinutes: 30,
      } as any,
      locale: 'en',
      user: { userId: 7, username: 'ada', name: 'Ada', role: 'user' },
      navigateToTaskDetail: () => undefined,
      navigateToSupportTicket: () => undefined,
    });

    expect(viewModel.taskStatusData[0].name).toBe('In Progress');
    expect(viewModel.focusTaskCount).toBe(1);
    expect(viewModel.supportNeedsAttention).toBe(1);
    expect(viewModel.attentionItems[0].reason).toBe('Overdue task');
  });

  it('localizes backend attention ticket metadata by selected locale', () => {
    const viewModel = buildDashboardViewModel({
      dashboardData: {
        attentionItems: [
          {
            id: 'ticket-200',
            sourceId: '200',
            type: 'ticket',
            title: 'test',
            reason: 'unassigned-ticket',
            tone: 'warning',
            meta: 'open / Developer Team / 140 gün açık',
            score: 80,
          },
        ],
      } as any,
      locale: 'en',
      user: { userId: 7, username: 'ada', name: 'Ada', role: 'user' },
      navigateToTaskDetail: () => undefined,
      navigateToSupportTicket: () => undefined,
    });

    expect(viewModel.attentionItems[0].reason).toBe('Unassigned ticket');
    expect(viewModel.attentionItems[0].meta).toBe('Open / Developer Team / open for 140 days');
  });

  it('localizes support ticket list relative dates by selected locale', () => {
    const viewModel = buildDashboardViewModel({
      dashboardData: {
        supportTickets: [
          {
            id: 'SUP-108',
            title: 'Support ticket',
            status: 'open',
            priority: 'medium',
            customerName: 'Developer Team',
            createdDate: '108 gün önce',
            slaStatus: 'on-track',
          },
        ],
      } as any,
      locale: 'en',
      user: { userId: 7, username: 'ada', name: 'Ada', role: 'user' },
      navigateToTaskDetail: () => undefined,
      navigateToSupportTicket: () => undefined,
    });

    expect(viewModel.visibleSupportTickets[0].status).toBe('Open');
    expect(viewModel.visibleSupportTickets[0].createdDate).toBe('108 days ago');
  });

  it('localizes recent task due date labels by selected locale', () => {
    const viewModel = buildDashboardViewModel({
      dashboardData: {
        openTasks: [
          {
            id: 'TSK-10',
            title: 'Late task',
            priority: 'high',
            assignee: 'Ada',
            column: 'In Progress',
            dueDate: 'Gecikmiş',
          },
        ],
      } as any,
      locale: 'en',
      user: { userId: 7, username: 'ada', name: 'Ada', role: 'user' },
      navigateToTaskDetail: () => undefined,
      navigateToSupportTicket: () => undefined,
    });

    expect(viewModel.visibleOpenTasks[0].dueDate).toBe('Overdue');
    expect(viewModel.attentionItems[0].meta).toBe('Ada / In Progress / Overdue');
  });
});
