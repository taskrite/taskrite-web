import type { DashboardData, DashboardWidgetPreference } from '../types';
export type VisualScenario = 'empty' | 'single' | 'medium' | 'dense' | 'support-only' | 'administration';
export const visualScenarios: VisualScenario[] = [
  'empty',
  'single',
  'medium',
  'dense',
  'support-only',
  'administration',
];

/** Synthetic fixtures, imported only by tests. Never production records or a runtime fallback. */
export function dashboardVisualFixture(scenario: VisualScenario) {
  const sparse = scenario === 'empty',
    single = scenario === 'single',
    dense = scenario === 'dense' || scenario === 'administration',
    supportOnly = scenario === 'support-only';
  const tasks = sparse || supportOnly ? 0 : single ? 1 : dense ? 128 : 24,
    completed = sparse || single || supportOnly ? 0 : dense ? 32 : 6,
    open = tasks - completed;
  const tickets = sparse ? 0 : single ? 1 : dense ? 8 : 3;
  const created =
    sparse || supportOnly
      ? [0, 0, 0, 0, 0, 0, 0]
      : single
        ? [0, 0, 0, 1, 0, 0, 0]
        : dense
          ? [24, 20, 18, 16, 18, 20, 12]
          : [2, 4, 5, 3, 4, 4, 2];
  const done =
    sparse || single || supportOnly ? [0, 0, 0, 0, 0, 0, 0] : dense ? [4, 6, 4, 5, 3, 6, 4] : [0, 1, 0, 2, 1, 2, 0];
  const data: DashboardData = {
    capabilities: [
      ...(!supportOnly ? ['dashboard.tasks.view'] : []),
      'dashboard.support.view',
      'dashboard.clockwork.view',
      ...(scenario === 'administration' ? ['dashboard.team.view'] : []),
    ],
    rangeStart: '2026-10-19',
    rangeEnd: '2026-10-25',
    dataTimeZone: 'UTC+03:00',
    totalTasks: tasks,
    completedTasks: completed,
    myOpenTaskCount: open,
    weeklyTotalTasks: tasks,
    weeklyCompletedTasks: completed,
    weeklyInProgressTasks: dense ? 32 : single || sparse || supportOnly ? 0 : 6,
    weeklyPendingTasks: dense ? 48 : single ? 1 : sparse || supportOnly ? 0 : 9,
    totalHours: sparse ? 0 : single ? 0.5 : 12.5,
    teamMembers: scenario === 'administration' ? 6 : 0,
    openSupportTickets: tickets,
    criticalTickets: dense ? 2 : 0,
    totalTodos: tasks,
    completedTodos: completed,
    openIssues: dense ? 9 : 0,
    completionRate: tasks ? Math.round((completed / tasks) * 100) : 0,
    taskCompletionRate: tasks ? Math.round((completed / tasks) * 100) : 0,
    ticketResolutionRate: 0,
    averageResponseTime: 0,
    slaComplianceRate: dense ? 92 : 0,
    slaObservationCount: dense ? 25 : 0,
    avgTaskCompletionTimeMinutes: 0,
    awaitingActionCount: dense ? 12 : 0,
    attentionSummary: {
      dueTodayTasks: dense ? 5 : 0,
      overdueTasks: dense ? 7 : 0,
      highPriorityTasks: dense ? 9 : 0,
      unassignedTickets: tickets ? 1 : 0,
    },
    taskStatusData: [],
    myWorkStatusData: open
      ? [
          { name: 'todo', value: single ? 1 : dense ? 48 : 9, color: '#6388e8' },
          ...(!single
            ? [
                { name: 'inprogress', value: dense ? 32 : 6, color: '#8d8fe8' },
                { name: 'review', value: dense ? 16 : 3, color: '#65b6a4' },
              ]
            : []),
        ]
      : [],
    weeklyProgressData: created.map((value, index) => ({
      date: `2026-10-${19 + index}`,
      day: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][index],
      created: value,
      completed: done[index],
    })),
    openTasks: Array.from({ length: Math.min(open, 8) }, (_, i) => ({
      id: String(i + 1),
      title: `Synthetic task ${i + 1}`,
      priority: i === 0 ? 'high' : 'medium',
      assignee: 'Synthetic user',
      dueDate: '2026-10-25',
      column: 'To do',
    })),
    supportTickets: Array.from({ length: tickets }, (_, i) => ({
      id: String(i + 1),
      title: `Synthetic inbound request ${i + 1}`,
      status: 'open',
      priority: dense && i < 2 ? 'critical' : 'medium',
      customerName: i % 2 ? 'Finance fixture' : 'Engineering fixture',
      createdDate: '2026-10-20',
      slaStatus: '',
    })),
    recentActivities: Array.from({ length: sparse ? 0 : single ? 1 : dense ? 10 : 4 }, (_, i) => ({
      id: `fixture-${i}`,
      type: supportOnly ? 'ticket' : i % 2 ? 'ticket' : 'task',
      title: `Synthetic ${supportOnly ? 'request' : 'work'} update ${i + 1}`,
      user: 'Fixture user',
      occurredAt: `2026-10-24T${String(9 + i).padStart(2, '0')}:00:00Z`,
      sourceId: String(i + 1),
    })),
    departmentBreakdown: sparse
      ? []
      : [
          { departmentId: 1, name: 'Engineering fixture', openRequests: supportOnly ? 0 : Math.ceil(tickets / 2) },
          { departmentId: 2, name: 'Finance fixture', openRequests: supportOnly ? tickets : Math.floor(tickets / 2) },
        ].filter(item => item.openRequests > 0),
    teamPerformanceData:
      scenario === 'administration'
        ? Array.from({ length: 6 }, (_, i) => ({
            name: `Fixture assignee ${i + 1}`,
            tasks: [20, 22, 18, 24, 16, 28][i],
            completed: [5, 6, 4, 8, 3, 6][i],
            hours: 2 + i,
          }))
        : [],
  };
  data.taskStatusData = [
    ...(data.myWorkStatusData ?? []),
    ...(completed ? [{ name: 'done', value: completed, color: '#65b6a4' }] : []),
  ];
  const keys = [
    'personal-summary',
    'quick-actions',
    ...(!supportOnly ? ['my-work', 'delivery-rhythm'] : []),
    'support-queue',
    'activity-feed',
    'department-insights',
    ...(scenario === 'administration' ? ['team-capacity'] : []),
  ];
  const preferences: DashboardWidgetPreference[] = keys.map((widgetKey, index) => ({
    widgetKey,
    position: index + 1,
    isVisible: true,
  }));
  return {
    data,
    keys,
    preferences,
    department: {
      id: 1,
      name: supportOnly ? 'Finance fixture' : 'Engineering fixture',
      code: supportOnly ? 'FINANCE' : 'IT',
    },
  };
}
