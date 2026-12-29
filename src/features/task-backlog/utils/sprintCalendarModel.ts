import type { SprintItem } from '@/features/task-management';
import { isBacklogSprint } from './backlogSections';

export type CalendarSprint = {
  sprint: SprintItem;
  start: Date | null;
  end: Date | null;
  hasDates: boolean;
  durationDays: number | null;
  isCurrent: boolean;
};

export type SprintCalendarRange = {
  start: Date;
  end: Date;
  totalDays: number;
};

export function parseSprintDate(value?: string | null): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== Number(value.slice(0, 4)) ||
    parsed.getMonth() + 1 !== Number(value.slice(5, 7)) ||
    parsed.getDate() !== Number(value.slice(8, 10))
    ? null
    : parsed;
}

export function buildCalendarViewTicks(range: SprintCalendarRange | null, view: 'week' | 'month'): Date[] {
  if (!range) return [];
  const ticks = [range.start];
  const next = new Date(range.start);
  if (view === 'week') next.setDate(next.getDate() + (8 - (next.getDay() || 7)));
  else {
    next.setDate(1);
    next.setMonth(next.getMonth() + 1);
  }
  while (next <= range.end) {
    ticks.push(new Date(next));
    if (view === 'week') next.setDate(next.getDate() + 7);
    else next.setMonth(next.getMonth() + 1);
  }
  return ticks;
}

export function getOverlappingSprints(item: CalendarSprint, items: CalendarSprint[]): CalendarSprint[] {
  if (!item.hasDates) return [];
  return items.filter(
    other =>
      other.sprint.id !== item.sprint.id && other.hasDates && other.start! <= item.end! && other.end! >= item.start!,
  );
}

export function buildCalendarSprints(sprints: SprintItem[], today: Date): CalendarSprint[] {
  return sprints
    .filter(sprint => !isBacklogSprint(sprint))
    .map(sprint => {
      const start = parseSprintDate(sprint.startDate);
      const end = parseSprintDate(sprint.endDate);
      const hasDates = Boolean(start && end && end >= start);
      const durationDays = hasDates ? Math.round((end!.getTime() - start!.getTime()) / 86400000) + 1 : null;

      return {
        sprint,
        start,
        end,
        hasDates,
        durationDays,
        isCurrent: Boolean(hasDates && start! <= today && end! >= today),
      };
    })
    .sort((left, right) => {
      if (left.start && right.start) return left.start.getTime() - right.start.getTime();
      if (left.start) return -1;
      if (right.start) return 1;
      return right.sprint.id - left.sprint.id;
    });
}

export function buildSprintCalendarRange(items: CalendarSprint[]): SprintCalendarRange | null {
  const dated = items.filter(item => item.hasDates);
  if (dated.length === 0) return null;

  const start = dated.reduce((min, item) => (item.start! < min ? item.start! : min), dated[0].start!);
  const end = dated.reduce((max, item) => (item.end! > max ? item.end! : max), dated[0].end!);
  const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);

  return { start, end, totalDays };
}

export function buildSprintCalendarTicks(range: SprintCalendarRange | null, maxTicks = 7): Date[] {
  if (!range) return [];

  const stepDays = Math.max(1, Math.ceil(range.totalDays / Math.max(1, maxTicks - 1)));
  const ticks: Date[] = [];

  for (let offset = 0; offset < range.totalDays; offset += stepDays) {
    const tick = new Date(range.start);
    tick.setDate(range.start.getDate() + offset);
    ticks.push(tick);
  }

  const lastTick = ticks[ticks.length - 1];
  if (!lastTick || lastTick.getTime() !== range.end.getTime()) {
    ticks.push(range.end);
  }

  return ticks;
}

export function getTodayOffsetPercent(range: SprintCalendarRange | null, today: Date): number | null {
  if (!range || today < range.start || today > range.end) return null;

  const offsetDays = Math.round((today.getTime() - range.start.getTime()) / 86400000);
  return Math.min(100, Math.max(0, (offsetDays / range.totalDays) * 100));
}
