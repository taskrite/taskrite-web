import { calendarDay, localDayKey } from '@/lib/format/businessTime';
export type DashboardTaskFocus = 'open' | 'overdue' | 'today' | 'upcoming' | 'high';
export function readDashboardTaskFocus(search: string): DashboardTaskFocus | null {
  const focus = new URLSearchParams(search).get('dashboardFocus');
  return ['open', 'overdue', 'today', 'upcoming', 'high'].includes(focus ?? '') ? (focus as DashboardTaskFocus) : null;
}
export function dashboardTaskHref(focus: DashboardTaskFocus) {
  return `/crm/task-management?dashboardFocus=${focus}`;
}
export function matchesDashboardTaskFocus(
  task: { dueDate?: string | null; priority?: string; productColumnId?: number; status?: string },
  focus: DashboardTaskFocus | null,
  columns: Array<{ id: number; status?: string }>,
  now = new Date(),
) {
  if (!focus) return true;
  const status = columns.find(column => column.id === task.productColumnId)?.status ?? task.status;
  if (status?.trim().toLowerCase() === 'done') return false;
  const today = localDayKey(now),
    due = calendarDay(task.dueDate);
  if (focus === 'open') return true;
  if (focus === 'high') return ['critical', 'high'].includes(task.priority?.toLowerCase() ?? '');
  if (focus === 'overdue') return Boolean(due && due < today);
  if (focus === 'today') return due === today;
  const end = new Date(now);
  end.setDate(end.getDate() + 7);
  return Boolean(due && due > today && due <= localDayKey(end));
}
