import { translate } from '@/i18n';
import { getSortLocale } from '@/lib/format/localeFormatting';
import type { DashboardData, AttentionItem, AttentionTone, DashboardOpenTask, DashboardSupportTicket } from '../types';

export type DashboardViewModel = {
  focusTaskCount: number;
  supportNeedsAttention: number;
  taskCompletionRate: number;
  criticalTickets: number;
  attentionItems: AttentionItem[];
  taskStatusData: Array<{ name: string; value: number; color: string }>;
  weeklyProgressData: Array<{ day: string; completed: number; created: number; openTasks?: number }>;
  teamPerformanceData: Array<{ name: string; tasks: number; completed: number; hours: number | null }>;
  visibleOpenTasks: DashboardOpenTask[];
  visibleSupportTickets: DashboardSupportTicket[];
  overdueTaskCount: number;
  todayTaskCount: number;
  highPriorityTaskCount: number;
  unassignedTicketCount: number;
};

type BuildDashboardViewModelInput = {
  dashboardData: DashboardData | null;
  locale: 'tr' | 'en';
  user: { userId?: number; username?: string; name?: string; role?: string } | null;
  navigateToTaskDetail: (taskId: string) => void;
  navigateToSupportTicket: (ticketId: string) => void;
};

function normalizeDashboardText(value?: string | null) {
  return String(value || '')
    .trim()
    .toLowerCase();
}

function isHighPriority(priority?: string | null) {
  const normalized = normalizeDashboardText(priority);
  return (
    normalized === 'critical' || normalized === 'high' || normalized.includes('kritik') || normalized.includes('yuksek')
  );
}

function isClosedTicketStatus(status?: string | null) {
  const normalized = normalizeDashboardText(status);
  return (
    normalized === 'resolved' || normalized === 'closed' || normalized.includes('cozul') || normalized.includes('kapal')
  );
}

function parseDateValue(value?: string | null): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function startOfDay(date: Date) {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
}

function taskDueState(task: DashboardOpenTask): 'overdue' | 'today' | 'none' {
  const dueDateText = String(task?.dueDate || '');
  const normalizedDue = normalizeDashboardText(dueDateText);
  if (normalizedDue.includes('overdue') || normalizedDue.includes('gecik')) return 'overdue';

  const dueDate = parseDateValue(task?.dueDate);
  if (!dueDate) return 'none';
  const todayStart = startOfDay(new Date());
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);
  if (dueDate < todayStart) return 'overdue';
  if (dueDate >= todayStart && dueDate < tomorrowStart) return 'today';
  return 'none';
}

function ticketAgeDays(ticket: DashboardSupportTicket) {
  const created = parseDateValue(ticket?.createdDate || ticket?.createdAt || ticket?.created_At);
  if (!created) return 0;
  return Math.max(0, Math.floor((Date.now() - created.getTime()) / 86400000));
}

function isTicketUnassigned(ticket: DashboardSupportTicket) {
  const assignee = ticket?.assignedTo ?? ticket?.assigned_To ?? ticket?.assignedToName ?? ticket?.assignedUserName;
  return assignee == null || String(assignee).trim().length === 0 || String(assignee).trim() === '-';
}

function localizeStatusLabel(value: string, locale: 'tr' | 'en') {
  const raw = String(value || '').trim();
  const normalized = normalizeDashboardText(raw).replace(/[_\s-]+/g, '-');

  if (normalized === 'open') return translate(locale, 'ui.dashboardViewModel.open');
  if (normalized === 'in-progress' || normalized === 'inprogress')
    return translate(locale, 'ui.dashboardViewModel.progress');
  if (normalized === 'waiting' || normalized === 'pending') return translate(locale, 'ui.dashboardViewModel.pending');
  if (normalized === 'resolved') return translate(locale, 'ui.dashboardViewModel.resolved');
  if (normalized === 'closed') return translate(locale, 'ui.dashboardViewModel.closed');

  return raw;
}

function localizeRelativeDuration(value: string, locale: 'tr' | 'en') {
  const raw = String(value || '').trim();
  const normalized = normalizeDashboardText(raw);
  const amount = raw.match(/\d+/)?.[0];
  if (!amount) return raw;

  const isMinute = normalized.includes('dk') || normalized.includes('minute') || normalized.includes('min');
  const isHour = normalized.includes('saat') || normalized.includes('hour');
  const isDay = normalized.includes('gün') || normalized.includes('gun') || normalized.includes('day');
  const isOpenFor = normalized.includes('açık') || normalized.includes('acik') || normalized.includes('open');
  const isAgo = normalized.includes('önce') || normalized.includes('once') || normalized.includes('ago');

  if (getSortLocale(locale).startsWith('tr')) {
    if (isOpenFor && isDay) return translate(locale, 'auto.dashboard_relativeOpenDays', { amount });
    if (isAgo && isMinute) return translate(locale, 'auto.dashboard_minutesAgo', { amount });
    if (isAgo && isHour) return translate(locale, 'auto.dashboard_hoursAgo', { amount });
    if (isAgo && isDay) return translate(locale, 'auto.dashboard_daysAgo', { amount });
    return raw;
  }

  if (isOpenFor && isDay) return `open for ${amount} ${amount === '1' ? 'day' : 'days'}`;
  if (isAgo && isMinute) return `${amount} ${amount === '1' ? 'minute' : 'minutes'} ago`;
  if (isAgo && isHour) return `${amount} ${amount === '1' ? 'hour' : 'hours'} ago`;
  if (isAgo && isDay) return `${amount} ${amount === '1' ? 'day' : 'days'} ago`;

  return raw;
}

function localizeDueDateLabel(value: string | undefined, locale: 'tr' | 'en') {
  const raw = String(value || '').trim();
  const normalized = normalizeDashboardText(raw);
  const amount = raw.match(/\d+/)?.[0];

  if (!raw) return raw;
  if (
    normalized.includes('ago') ||
    normalized.includes('önce') ||
    normalized.includes('once') ||
    normalized.includes('open for')
  )
    return raw;
  if (normalized.includes('gecik') || normalized.includes('overdue'))
    return translate(locale, 'ui.dashboardViewModel.overdue');
  if (normalized === 'bugün' || normalized === 'bugun' || normalized === 'today')
    return translate(locale, 'ui.dashboardViewModel.today');
  if (normalized === 'yarın' || normalized === 'yarin' || normalized === 'tomorrow')
    return translate(locale, 'ui.dashboardViewModel.tomorrow');
  if (
    amount &&
    (normalized.includes('gün') ||
      normalized.includes('gun') ||
      normalized.includes(' day') ||
      normalized.endsWith('d'))
  ) {
    return translate(locale, 'auto.dashboard_daysShort', { amount, unit: amount === '1' ? 'day' : 'days' });
  }
  if (amount && (normalized.includes('hafta') || normalized.includes('week'))) {
    return translate(locale, 'auto.dashboard_weeksShort', { amount, unit: amount === '1' ? 'week' : 'weeks' });
  }

  return raw;
}

function localizeDashboardMeta(meta: string | undefined, locale: 'tr' | 'en') {
  return String(meta || '')
    .split(' / ')
    .map(part => localizeDueDateLabel(localizeRelativeDuration(localizeStatusLabel(part, locale), locale), locale))
    .filter(Boolean)
    .join(' / ');
}

function isTaskAssignedToCurrentUser(task: DashboardOpenTask, user: BuildDashboardViewModelInput['user']) {
  if (!user) return true;

  const taskAssigneeId = Number(
    task?.assigneeId ?? task?.AssigneeId ?? task?.assigneeUserId ?? task?.AssigneeUserId ?? 0,
  );
  if (Number.isFinite(taskAssigneeId) && taskAssigneeId > 0) {
    return taskAssigneeId === user.userId;
  }

  const assignee = normalizeDashboardText(task?.assignee ?? task?.Assignee);
  if (!assignee) return false;

  const userNames = [user.username, user.name].map(value => normalizeDashboardText(value)).filter(Boolean);

  return userNames.some(name => assignee === name || assignee.includes(name));
}

function getLocalizedTaskStatusLabel(rawName: string, locale: 'tr' | 'en') {
  const normalized = String(rawName || '')
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, '-');
  const translations = {
    tr: {
      completed: 'Tamamlandı',
      inProgress: 'Devam Ediyor',
      pending: 'Beklemede',
    },
    en: {
      completed: 'Completed',
      inProgress: 'In Progress',
      pending: 'Pending',
    },
  } as const;

  const t = translations[locale];
  if (
    normalized.includes('complete') ||
    normalized.includes('tamam') ||
    normalized.includes('done') ||
    normalized.includes('closed') ||
    normalized.includes('production')
  ) {
    return t.completed;
  }

  if (normalized.includes('progress') || normalized.includes('devam')) {
    return t.inProgress;
  }

  if (normalized.includes('pending') || normalized.includes('bekle')) {
    return t.pending;
  }

  return rawName;
}

function getAttentionReasonLabel(reason: string, type: 'task' | 'ticket', locale: 'tr' | 'en') {
  const normalized = normalizeDashboardText(reason);
  const labels: Record<string, string> = {
    'overdue-task': translate(locale, 'ui.dashboardViewModel.overdueTask2'),
    'due-today': translate(locale, 'ui.dashboardViewModel.dueToday'),
    'critical-task': translate(locale, 'ui.dashboardViewModel.criticalTask'),
    'high-priority': translate(locale, 'ui.dashboardViewModel.highPriority'),
    'critical-ticket': translate(locale, 'ui.dashboardViewModel.criticalTicket'),
    'unassigned-ticket': translate(locale, 'ui.dashboardViewModel.unassignedTicket'),
    'stale-ticket': translate(locale, 'ui.dashboardViewModel.openSeveralDays'),
  };

  return (
    labels[normalized] ||
    (type === 'task'
      ? translate(locale, 'ui.dashboardViewModel.task')
      : translate(locale, 'ui.dashboardViewModel.ticket'))
  );
}

export function buildDashboardViewModel({
  dashboardData,
  locale,
  user,
  navigateToTaskDetail,
  navigateToSupportTicket,
}: BuildDashboardViewModelInput): DashboardViewModel {
  const openTasks = dashboardData?.openTasks ?? [];
  const supportTickets = dashboardData?.supportTickets ?? [];
  const criticalTickets = dashboardData?.criticalTickets ?? 0;
  const taskCompletionRate = dashboardData?.taskCompletionRate ?? 0;

  const focusTaskCount =
    openTasks.filter((task: DashboardOpenTask) => ['critical', 'high'].includes(String(task.priority).toLowerCase()))
      .length || openTasks.length;
  const supportNeedsAttention =
    criticalTickets ||
    supportTickets.filter(
      (ticket: DashboardSupportTicket) => !isClosedTicketStatus(ticket.status) && isTicketUnassigned(ticket),
    ).length;

  const taskStatusData = (dashboardData?.taskStatusData || []).map(entry => ({
    ...entry,
    name: getLocalizedTaskStatusLabel(entry.name, locale),
  }));

  const visibleOpenTasks = openTasks.slice(0, 5).map((task: DashboardOpenTask) => ({
    ...task,
    dueDate: localizeDueDateLabel(task.dueDate, locale),
  }));
  const visibleSupportTickets = supportTickets.slice(0, 5).map((ticket: DashboardSupportTicket) => ({
    ...ticket,
    status: localizeStatusLabel(ticket.status, locale),
    createdDate: localizeRelativeDuration(ticket.createdDate, locale),
  }));

  const backendAttentionItems = (dashboardData?.attentionItems || []).map((item): AttentionItem => {
    const type = item.type === 'ticket' ? 'ticket' : 'task';
    const sourceId = item.sourceId || item.id.replace(/^(task|ticket)-/i, '');
    return {
      id: item.id,
      title: item.title,
      meta: localizeDashboardMeta(item.meta, locale),
      reason: getAttentionReasonLabel(item.reason, type, locale),
      type,
      tone: item.tone === 'danger' || item.tone === 'info' || item.tone === 'warning' ? item.tone : 'warning',
      score: item.score,
      onClick: () => {
        if (type === 'task') {
          navigateToTaskDetail(sourceId);
          return;
        }
        navigateToSupportTicket(sourceId);
      },
    };
  });

  const clientAttentionItems: AttentionItem[] = [
    ...openTasks.flatMap((task: DashboardOpenTask) => {
      if (!isTaskAssignedToCurrentUser(task, user)) return [];
      const dueState = taskDueState(task);
      const highPriority = isHighPriority(task.priority);
      if (dueState === 'none' && !highPriority) return [];
      const tone: AttentionTone =
        dueState === 'overdue' || normalizeDashboardText(task.priority) === 'critical' ? 'danger' : 'warning';
      const reason =
        dueState === 'overdue'
          ? translate(locale, 'ui.dashboardViewModel.overdueTask')
          : dueState === 'today'
            ? translate(locale, 'ui.dashboardViewModel.dueToday2')
            : translate(locale, 'ui.dashboardViewModel.highPriority2');
      return [
        {
          id: `task-${task.id}`,
          title: task.title || `Task ${task.id}`,
          meta: localizeDashboardMeta([task.assignee, task.column, task.dueDate].filter(Boolean).join(' / '), locale),
          reason,
          type: 'task' as const,
          tone,
          score: (dueState === 'overdue' ? 100 : dueState === 'today' ? 80 : 55) + (highPriority ? 20 : 0),
          onClick: () => navigateToTaskDetail(String(task.id)),
        },
      ];
    }),
    ...supportTickets.flatMap((ticket: DashboardSupportTicket) => {
      const priority = normalizeDashboardText(ticket.priority);
      const ageDays = ticketAgeDays(ticket);
      const unassigned = isTicketUnassigned(ticket);
      const critical = priority === 'critical' || priority.includes('kritik');
      const stale = ageDays >= 3 && !isClosedTicketStatus(ticket.status);
      if (!critical && !unassigned && !stale) return [];
      const reason = critical
        ? translate(locale, 'ui.dashboardViewModel.criticalTicket2')
        : unassigned
          ? translate(locale, 'ui.dashboardViewModel.unassignedTicket2')
          : translate(locale, 'ui.dashboardViewModel.openSeveralDays2');
      return [
        {
          id: `ticket-${ticket.id}`,
          title: ticket.title || `Ticket ${ticket.id}`,
          meta: localizeDashboardMeta(
            [ticket.status, ticket.customerName, ticket.createdDate].filter(Boolean).join(' / '),
            locale,
          ),
          reason,
          type: 'ticket' as const,
          tone: critical ? ('danger' as const) : ('warning' as const),
          score: (critical ? 95 : unassigned ? 75 : 60) + Math.min(ageDays, 10),
          onClick: () => navigateToSupportTicket(String(ticket.id)),
        },
      ];
    }),
  ]
    .sort((left, right) => right.score - left.score)
    .slice(0, 8);

  const attentionItems = backendAttentionItems.length > 0 ? backendAttentionItems : clientAttentionItems;

  const backendAttentionSummary = dashboardData?.attentionSummary;
  const overdueTaskCount =
    backendAttentionSummary?.overdueTasks ??
    openTasks.filter((task: DashboardOpenTask) => taskDueState(task) === 'overdue').length;
  const todayTaskCount =
    backendAttentionSummary?.dueTodayTasks ??
    openTasks.filter((task: DashboardOpenTask) => taskDueState(task) === 'today').length;
  const highPriorityTaskCount =
    backendAttentionSummary?.highPriorityTasks ??
    openTasks.filter((task: DashboardOpenTask) => isHighPriority(task.priority)).length;
  const unassignedTicketCount =
    backendAttentionSummary?.unassignedTickets ??
    supportTickets.filter(
      (ticket: DashboardSupportTicket) => !isClosedTicketStatus(ticket.status) && isTicketUnassigned(ticket),
    ).length;

  return {
    focusTaskCount,
    supportNeedsAttention,
    taskCompletionRate,
    criticalTickets,
    attentionItems,
    taskStatusData,
    weeklyProgressData: dashboardData?.weeklyProgressData ?? [],
    teamPerformanceData: dashboardData?.teamPerformanceData ?? [],
    visibleOpenTasks,
    visibleSupportTickets,
    overdueTaskCount,
    todayTaskCount,
    highPriorityTaskCount,
    unassignedTicketCount,
  };
}
