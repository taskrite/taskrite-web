import { translate } from '@/i18n';

export type SprintMarker = { id: number; kind: 'start' | 'end'; status: string; label: string; overlapNote?: string };
type MarkerSprint = {
  id: number;
  name: string;
  status?: string | null;
  startDate?: string | null;
  endDate?: string | null;
};

/** Groups sprint start and end days by `yyyy-MM-dd` so the month grid can mark them. */
export function buildSprintMarkers(sprints: MarkerSprint[], locale: string): Record<string, SprintMarker[]> {
  const markers: Record<string, SprintMarker[]> = {};
  const add = (date: string | null | undefined, marker: SprintMarker) => {
    const key = date?.slice(0, 10);
    if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
    (markers[key] ??= []).push(marker);
  };
  const day = (value?: string | null) => value?.slice(0, 10) ?? '';
  // Open sprints whose dates cross each other are marked, so a double-booked team is visible on the calendar.
  const overlapsOf = (sprint: MarkerSprint) =>
    sprint.status === 'completed' || !day(sprint.startDate) || !day(sprint.endDate)
      ? []
      : sprints
          .filter(
            other =>
              other.id !== sprint.id &&
              other.status !== 'completed' &&
              day(other.startDate) &&
              day(other.endDate) &&
              day(other.startDate) <= day(sprint.endDate) &&
              day(other.endDate) >= day(sprint.startDate),
          )
          .map(other => other.name);
  for (const sprint of sprints) {
    const status = sprint.status ?? 'planned';
    const overlaps = overlapsOf(sprint);
    const overlapNote = overlaps.length
      ? translate(locale, 'sprintWorkspace.calendarOverlap', { names: overlaps.join(', ') })
      : undefined;
    add(sprint.startDate, {
      id: sprint.id,
      kind: 'start',
      status,
      overlapNote,
      label: translate(locale, 'sprintWorkspace.calendarStart', { name: sprint.name }),
    });
    add(sprint.endDate, {
      id: sprint.id,
      kind: 'end',
      status,
      overlapNote,
      label: translate(locale, 'sprintWorkspace.calendarEnd', { name: sprint.name }),
    });
  }
  return markers;
}
