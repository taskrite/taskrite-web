'use strict';
const notMeasured = reason => ({ status: 'NOT_MEASURED', reason });
function summarize(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return notMeasured('No successful browser samples');
  if (sorted.length < 5) return notMeasured('At least five successful samples are required');
  const middle = sorted.length / 2;
  return {
    status: 'MEASURED',
    samples: sorted.length,
    median: sorted.length % 2 ? sorted[Math.floor(middle)] : (sorted[middle - 1] + sorted[middle]) / 2,
    p95: sorted[Math.ceil(sorted.length * 0.95) - 1],
  };
}
const scenarios = [
  ...[100, 500, 1000, 5000].flatMap(tasks =>
    [5, 20].map(columns => ({
      id: `tasks-${tasks}-${columns}`,
      kind: 'tasks',
      tasks,
      columns,
      route: '/crm/task-management',
      ready: '[role="button"][aria-label="#1 Perf task 1"]',
      actions: ['filter', 'drag-drop', 'task-detail', 'sprint-switch', 'scroll'],
    })),
  ),
  ...[50, 500, 2000].map(messages => ({
    id: `chat-${messages}`,
    kind: 'chat',
    messages,
    route: '/crm/chat',
    ready: 'text=Perf chat',
    actions: [
      'cursor-pagination',
      'prepend-anchor',
      'reactions',
      'attachment-preview',
      'chat-switch',
      'signalr-reconnect',
      'long-session-30-60-min',
    ],
  })),
  {
    id: 'dashboard',
    kind: 'dashboard',
    route: '/dashboard',
    ready: '.react-grid-layout',
    actions: ['department-switch', 'date-range', 'widgets', 'charts', 'workspace-switch'],
  },
  {
    id: 'reporting-5000',
    kind: 'reporting',
    route: '/crm/customer-ticket-reporting',
    ready: 'text=Perf customer',
    actions: ['filter', 'search', 'sort', 'export', 'product-switch'],
  },
];
module.exports = { notMeasured, summarize, scenarios };
