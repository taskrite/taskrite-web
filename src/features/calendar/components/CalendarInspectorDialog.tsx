import { Dialog, DialogPanel } from '@headlessui/react';
import { isSameDay, parseISO } from 'date-fns';
import { DialogNotificationRegion } from '@/components/feedback/NotificationSurface';
import type { CalendarInspector } from '../hooks/useCalendarInspector';
import type { CalendarEventDetail, CalendarEventSummary, CalendarTaskItem, ThemeMode } from '../types';
import type { CalendarCopy } from '../utils/copy';
import { eventLoadErrorText } from '../utils/requestErrors';
import { occursOnDay } from '../utils/scheduling';
import CalendarDayInspector from './CalendarDayInspector';
import CalendarDetailModal from './CalendarDetailModal';

type Props = {
  theme: ThemeMode;
  copy: CalendarCopy;
  inspector: CalendarInspector;
  events: CalendarEventSummary[];
  tasks: CalendarTaskItem[];
  noteSaving: boolean;
  onSaveNote: () => void;
  onEditEvent: (event: CalendarEventDetail) => void;
  onOpenEvent: (id: number) => void;
  onOpenTaskPage: () => void;
  onCopyMeetingLink: () => void;
  onShiftDay: (offset: number) => void;
  onCreateEvent: (day: Date) => void;
};

/** The drawer next to the schedule: the opened event or task, or the summary of the chosen day. */
export default function CalendarInspectorDialog(props: Props) {
  const { theme, copy, inspector, events, tasks } = props;
  const { event, task, error, selectedDate } = inspector;

  const returnToDay = () => {
    if (selectedDate) inspector.openDay(selectedDate);
    else inspector.closeItem();
  };

  const renderItem = () => (
    <CalendarDetailModal
      theme={theme}
      copy={copy}
      open
      onClose={inspector.closeAll}
      onBack={inspector.dayOpen ? returnToDay : undefined}
      loading={inspector.loading}
      detailError={error ? eventLoadErrorText(error, copy) : undefined}
      onRetry={error && error.status !== 404 ? inspector.reload : undefined}
      selectedEvent={event}
      selectedTask={task}
      noteDraft={inspector.noteDraft}
      noteSaving={props.noteSaving}
      noteError={inspector.noteError ?? undefined}
      setNoteDraft={inspector.setNoteDraft}
      onSaveNote={props.onSaveNote}
      onEdit={() => (event ? props.onEditEvent(event) : undefined)}
      onDelete={() => inspector.setConfirmingDelete(true)}
      onOpenTask={props.onOpenTaskPage}
      onCopyMeetingLink={props.onCopyMeetingLink}
    />
  );

  const renderDay = () => (
    <CalendarDayInspector
      theme={theme}
      copy={copy}
      open={inspector.dayOpen}
      date={selectedDate}
      events={selectedDate ? events.filter(item => occursOnDay(item, selectedDate)) : []}
      tasks={selectedDate ? tasks.filter(item => item.dueDate && isSameDay(parseISO(item.dueDate), selectedDate)) : []}
      onClose={inspector.closeDay}
      onPreviousDay={() => props.onShiftDay(-1)}
      onNextDay={() => props.onShiftDay(1)}
      onCreateEvent={props.onCreateEvent}
      onOpenEvent={props.onOpenEvent}
      onOpenTask={inspector.openTask}
    />
  );

  return (
    <Dialog
      open
      onClose={() => {
        if (!inspector.confirmingDelete) inspector.closeAll();
      }}
      aria-label={event?.title ?? task?.title ?? copy.detail}
      className={`calendar-workspace calendar-drawer-root ${theme === 'dark' ? 'calendar-dark' : ''}`}
    >
      <div className="calendar-inspector-backdrop" aria-hidden="true" />
      <DialogPanel className="calendar-inspector-container">
        {inspector.hasItem ? renderItem() : renderDay()}
        <DialogNotificationRegion />
      </DialogPanel>
    </Dialog>
  );
}
