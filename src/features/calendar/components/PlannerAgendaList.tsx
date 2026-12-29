import React from 'react';
import { isSameDay, parseISO } from 'date-fns';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { CalendarAgendaItem, ThemeMode } from '../types';
import { groupAgendaItems } from '../utils/agendaGroups';
import { eventTypeColor } from '../utils/calendarHelpers';
import { codeLabel, type CalendarCopy } from '../utils/copy';
import { formatCalendarDate, formatCalendarTime } from '../utils/dateLabels';
import { EmptyPlannerState } from './PlannerStates';
import { TaskPriority, calendarTaskKey, taskStatusText, taskStatusTone } from './presentation';

/** Start and end of an item; the end also names its day when the item runs past midnight. */
function AgendaTime({ item, copy }: { item: CalendarAgendaItem; copy: CalendarCopy }) {
  if (item.allDay) return copy.formAllDay;

  const endsAnotherDay =
    Boolean(item.endDateTime) && !isSameDay(parseISO(item.startDateTime), parseISO(item.endDateTime!));
  return (
    <>
      <time dateTime={item.startDateTime}>{formatCalendarTime(item.startDateTime, copy)}</time>
      {item.endDateTime && (
        <>
          {' '}
          –{' '}
          <time dateTime={item.endDateTime}>
            {formatCalendarDate(item.endDateTime, copy, {
              hour: '2-digit',
              minute: '2-digit',
              ...(endsAnotherDay ? { day: 'numeric', month: 'short' } : {}),
            })}
          </time>
        </>
      )}
    </>
  );
}

function AgendaRow({
  theme,
  copy,
  item,
  onOpen,
}: {
  theme: ThemeMode;
  copy: CalendarCopy;
  item: CalendarAgendaItem;
  onOpen: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const isTask = item.source === 'task';
  return (
    <button
      type="button"
      onClick={onOpen}
      className={`calendar-agenda-row grid w-full gap-3 rounded-md border px-4 py-3 text-left transition focus:outline-none focus:ring-2 focus:ring-blue-500/25 md:grid-cols-[96px_minmax(0,1fr)_auto] ${workspace.surface}`}
    >
      <div className={`text-sm font-semibold ${workspace.textPrimary}`}>
        <AgendaTime item={item} copy={copy} />
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`inline-flex h-2.5 w-2.5 rounded-full ${eventTypeColor(item.type)}`} />
          {isTask ? <span className="cal-day-row-key">{calendarTaskKey({ id: item.id })}</span> : null}
          <span className={`min-w-0 break-words text-sm font-semibold ${workspace.textPrimary}`}>{item.title}</span>
        </div>
        {/* No description here: the title already says it and details are one click away. */}
        <div className={`mt-1.5 flex flex-wrap items-center gap-2 text-xs ${workspace.textSecondary}`}>
          <span>{isTask ? copy.taskItem : codeLabel(copy, 'eventType', item.type)}</span>
          {item.status ? (
            <span className="tr-status-pill" data-tone={taskStatusTone(item)}>
              {isTask ? taskStatusText(item, copy.localeCode) : codeLabel(copy, 'status', item.status)}
            </span>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 md:justify-end">
        {item.priority ? <TaskPriority priority={item.priority} localeCode={copy.localeCode} /> : null}
      </div>
    </button>
  );
}

/** Upcoming events and due tasks as one chronological list, grouped by day. */
export default function PlannerAgendaList({
  theme,
  copy,
  items,
  onOpenItem,
}: {
  theme: ThemeMode;
  copy: CalendarCopy;
  items: CalendarAgendaItem[];
  onOpenItem: (item: CalendarAgendaItem) => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const groups = React.useMemo(() => groupAgendaItems(items, copy), [copy, items]);

  if (items.length === 0) {
    return <EmptyPlannerState theme={theme} title={copy.emptyTitle} description={copy.emptyDescription} />;
  }

  return (
    <div className="calendar-agenda space-y-5">
      {groups.map(group => (
        <section key={group.key} className="space-y-2">
          <div
            className={`calendar-agenda-day sticky top-0 z-10 border-b py-2 text-[13px] font-medium ${workspace.pageBg} ${workspace.border} ${workspace.textLabel}`}
          >
            <span>{group.label}</span>
            <span className="calendar-agenda-count">
              {group.items.length} {group.items.length === 1 ? copy.agendaItemsOne : copy.agendaItemsOther}
            </span>
          </div>
          <div className="space-y-2">
            {group.items.map(item => (
              <AgendaRow
                key={`${item.source}-${item.id}`}
                theme={theme}
                copy={copy}
                item={item}
                onOpen={() => onOpenItem(item)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
