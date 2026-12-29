'use strict';
// Synthetic DTOs only. Unknown endpoints must fail fixture coverage, never use a real API.
function fixtureFor(url, scenario) {
  const path = url.pathname.toLowerCase();
  const size = scenario.tasks || 100;
  const columns = Array.from({ length: scenario.columns || 5 }, (_, i) => ({
    id: i + 1,
    productId: 1,
    columnName: ['todo', 'in-progress', 'review', 'ready-to-deploy', 'production'][i % 5],
    columnLabel: `Perf column ${i + 1}`,
    columnOrder: i,
    status: i === (scenario.columns || 5) - 1 ? 'done' : 'todo',
    icon: '',
    color: 'blue',
    isDefault: i === 0,
  }));
  const tasks = Array.from({ length: size }, (_, i) => ({
    id: i + 1,
    productId: 1,
    title: `Perf task ${i + 1}`,
    description: '',
    descriptionPreview: '',
    status: 'todo',
    productColumnId: (i % columns.length) + 1,
    priority: 'medium',
    assignee: 'Perf User',
    assigneeId: 1,
    sprintId: 1,
    sprintIds: [1],
    storyPoints: i % 8,
    dueDate: '',
    createdAt: '2026-01-01T00:00:00Z',
    tags: [],
    comments: [],
    attachments: [],
    subtasks: [],
    commentCount: 0,
    attachmentCount: 0,
  }));
  const users = [{ userId: 1, id: 1, username: 'perf', name: 'Perf User', role: 'Owner', productRole: 'Owner' }];
  const page = (items, pageSize = Number(url.searchParams.get('pageSize') || 250)) => {
    const number = Number(url.searchParams.get('page') || 1);
    return {
      items: items.slice((number - 1) * pageSize, number * pageSize),
      page: number,
      pageSize,
      totalCount: items.length,
      total: items.length,
      totalPages: Math.max(1, Math.ceil(items.length / pageSize)),
    };
  };
  if (path === '/api/products')
    return {
      products: [
        {
          id: 1,
          name: 'Perf workspace',
          accountId: 1,
          accountName: 'Perf account',
          role: 'Owner',
          productRole: 'Owner',
        },
      ],
      total: 1,
    };
  if (path === '/api/workspace-accounts')
    return {
      accounts: [{ id: 1, name: 'Perf account', role: 'Owner', canManageBilling: true }],
      canCreateCompany: true,
    };
  if (path === '/api/products/roles')
    return [
      {
        id: 1,
        key: 'owner',
        name: 'Owner',
        isActive: true,
        canManageMembers: true,
        canAccessDeliveryControl: true,
        canAccessBilling: true,
      },
    ];
  if (path.includes('user-department'))
    return { found: true, departmentId: 1, department: 'Engineering', productRole: 'Owner', role: 'Owner' };
  if (/\/products\/user\/role\/\d+$/.test(path)) return { role: 'Owner' };
  if (path === '/api/productcolumns') return columns;
  if (path === '/api/tasks/summary') return page(tasks);
  if (path === '/api/tasks/sprints')
    return page([
      { id: 1, productId: 1, name: 'Perf sprint', status: 'active', startDate: '2026-01-01', endDate: '2026-12-31' },
    ]);
  if (path === '/api/tasks') return tasks;
  if (/^\/api\/tasks\/\d+$/.test(path)) return tasks.find(task => task.id === Number(path.split('/').pop()));
  if (/^\/api\/tasks\/\d+\/(comments|subtasks|attachments|history|time-entries)$/.test(path)) return [];
  if (path.includes('product-users') || path.includes('all-users') || /\/products\/\d+\/users$/.test(path))
    return users;
  if (/\/products\/\d+\/departments$/.test(path))
    return { departments: [{ id: 1, productId: 1, name: 'Engineering' }] };
  if (path.endsWith('/customer-ticketing/report')) {
    const tickets = Array.from({ length: 5000 }, (_, i) => ({
      id: i + 1,
      customerId: 1,
      subject: `Perf ticket ${i + 1}`,
      description: '',
      status: 'open',
      priority: 'medium',
      createdAt: '2026-01-01T00:00:00Z',
      unreadForOperationsCount: 0,
      messages: [],
      messageCount: 0,
    }));
    return {
      totals: {
        totalCustomers: 1,
        activeCustomers: 1,
        openTickets: tickets.length,
        waitingOnOperations: 0,
        waitingOnCustomer: 0,
        resolvedTickets: 0,
      },
      customers: [
        {
          id: 1,
          productId: 1,
          companyName: 'Perf customer',
          contactName: 'Perf Contact',
          contactEmail: 'perf@example.invalid',
          isActive: true,
          openTicketCount: tickets.length,
          totalTicketCount: tickets.length,
          createdAt: '2026-01-01T00:00:00Z',
        },
      ],
      tickets,
    };
  }
  if (/\/chat\/groups\/\d+$/.test(path)) return [{ id: 1, groupId: 1, name: 'Perf chat', productId: 1 }];
  if (/\/chat\/messages\/\d+$/.test(path)) {
    const count = scenario.messages || 50;
    const before = Number(url.searchParams.get('beforeMessageId') || count + 1);
    const limit = Number(url.searchParams.get('pageSize') || 50);
    const messages = Array.from({ length: Math.min(limit, before - 1) }, (_, i) => ({
      id: Math.max(1, before - limit) + i,
      groupId: 1,
      senderId: 1,
      sender: 'perf',
      message: `Perf message ${Math.max(1, before - limit) + i}`,
      createdAt: '2026-01-01T00:00:00Z',
      reactions: [],
    }));
    return { messages, hasMore: before - limit > 1, oldestMessageId: messages[0]?.id ?? null };
  }
  return undefined;
}
module.exports = { fixtureFor };
