import React from 'react';
import EnterpriseState from '@/components/feedback/EnterpriseState';
import RequestErrorNotice from '@/components/feedback/RequestErrorNotice';
import type { CalendarAgendaItem, CalendarEventSummary, CalendarTaskItem, CalendarViewMode, ThemeMode } from '../types';
import { getVisibleDays, normalizeAgendaItems } from '../utils/calendarHelpers';
import type { CalendarCopy } from '../utils/copy';
import type { CalendarRequestError } from '../utils/requestErrors';
import { groupCalendarItems } from '../utils/scheduling';
import type { SprintMarker } from '../utils/sprintMarkers';
import CalendarMonthGrid from './CalendarMonthGrid';
import CalendarTimeGrid from './CalendarTimeGrid';
import PlannerAgendaList from './PlannerAgendaList';
import { PlannerLoadingSkeleton } from './PlannerStates';

type Props = {
  theme: ThemeMode;
  copy: CalendarCopy;
  view: CalendarViewMode;
  anchorDate: Date;
  selectedDate: Date | null;
  events: CalendarEventSummary[];
  tasks: CalendarTaskItem[];
  agendaItems: CalendarAgendaItem[];
  sprintMarkers: Record<string, SprintMarker[]>;
  loading: boolean;
  error: CalendarRequestError | null;
  /** Events and tasks loaded but the agenda did not; the list is built from them instead. */
  agendaFailed: boolean;
  filtered: boolean;
  onRetry: () => void;
  onClearFilters: () => void;
  onOpenEvent: (id: number) => void;
  onOpenTask: (task: CalendarTaskItem) => void;
  onSelectDay: (day: Date) => void;
  onCreateEventDay: (day: Date, preserveTime?: boolean) => void;
};

/** The schedule in the chosen view, or why there is nothing to show. */
export default function CalendarSchedule(props: Props) {
  const { theme, copy, view, anchorDate, selectedDate, events, tasks, agendaItems, onOpenEvent, onOpenTask } = props;
  const days = React.useMemo(() => getVisibleDays(anchorDate, view), [anchorDate, view]);
  const itemsByDate = React.useMemo(() => groupCalendarItems(events, tasks, days), [events, tasks, days]);
  const listedItems = React.useMemo(
    () => (agendaItems.length > 0 ? agendaItems : normalizeAgendaItems(events, tasks)),
    [agendaItems, events, tasks],
  );

  const openAgendaItem = (item: CalendarAgendaItem) => {
    if (item.source !== 'task') {
      onOpenEvent(item.id);
      return;
    }
    const task = tasks.find(entry => entry.id === item.id);
    if (task) onOpenTask(task);
  };

  const renderView = () => {
    if (props.loading) {
      return (
        <div role="status" aria-label={copy.loading}>
          <PlannerLoadingSkeleton theme={theme} />
        </div>
      );
    }

    if (props.error) {
      return <RequestErrorNotice source="calendar" status={props.error.status} onRetry={props.onRetry} />;
    }

    if (!events.length && !tasks.length && !agendaItems.length && props.filtered) {
      return (
        <EnterpriseState
          variant="empty"
          compact
          title={copy.filteredEmpty}
          actions={
            <button type="button" className="calendar-button" onClick={props.onClearFilters}>
              {copy.clearAll}
            </button>
          }
        />
      );
    }

    if (view === 'agenda') {
      return <PlannerAgendaList theme={theme} copy={copy} items={listedItems} onOpenItem={openAgendaItem} />;
    }

    const gridProps = {
      theme,
      copy,
      days,
      itemsByDate,
      selectedDate,
      onOpenEvent,
      onOpenTask,
      onSelectDay: props.onSelectDay,
      onCreateEventDay: props.onCreateEventDay,
    };
    if (view === 'month') {
      return <CalendarMonthGrid {...gridProps} anchorDate={anchorDate} sprintMarkers={props.sprintMarkers} />;
    }
    // The key gives week and day their own grid, so "working hours only" is not carried from one to the other.
    return <CalendarTimeGrid key={view} {...gridProps} />;
  };

  return (
    <>
      {props.agendaFailed && !props.error && view === 'agenda' && (
        <div className="calendar-inline-notice" role="status">
          {copy.agendaFallback}{' '}
          <button type="button" className="calendar-button" onClick={props.onRetry}>
            {copy.retry}
          </button>
        </div>
      )}
      {renderView()}
    </>
  );
}
