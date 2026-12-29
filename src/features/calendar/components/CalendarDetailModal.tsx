import React from 'react';
import EnterpriseState from '@/components/feedback/EnterpriseState';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { CalendarEventDetail, CalendarTaskItem, ThemeMode } from '../types';
import type { CalendarCopy } from '../utils/copy';
import CalendarEventDetails from './CalendarEventDetails';
import CalendarTaskDetails from './CalendarTaskDetails';
import { InspectorCloseButton } from './InspectorButtons';

type Props = {
  theme: ThemeMode;
  copy: CalendarCopy;
  open: boolean;
  onClose: () => void;
  onBack?: () => void;
  loading: boolean;
  detailError?: string;
  onRetry?: () => void;
  selectedEvent: CalendarEventDetail | null;
  selectedTask: CalendarTaskItem | null;
  noteDraft: string;
  noteSaving?: boolean;
  noteError?: string;
  setNoteDraft: React.Dispatch<React.SetStateAction<string>>;
  onSaveNote: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onOpenTask: () => void;
  onCopyMeetingLink: () => void;
};

/** Side panel for the selected event or task, including its loading and error states. */
export default function CalendarDetailModal(props: Props) {
  const { theme, copy, loading, detailError, selectedEvent, selectedTask, onBack, onClose, onRetry, onOpenTask } =
    props;
  const workspace = getWorkspaceStyles(theme);

  if (!props.open) return null;

  const renderContent = () => {
    if ((loading && !selectedEvent) || detailError) {
      return (
        <div className="overflow-y-auto p-4">
          <div className="mb-3 flex justify-end">
            <InspectorCloseButton label={copy.close} onClick={onClose} />
          </div>
          <EnterpriseState
            variant={detailError ? 'error' : 'loading'}
            title={detailError || copy.loading}
            compact
            actions={
              onRetry && (
                <button type="button" className="calendar-button" onClick={onRetry}>
                  {copy.retry}
                </button>
              )
            }
          />
        </div>
      );
    }

    if (selectedEvent) {
      return (
        <CalendarEventDetails
          theme={theme}
          copy={copy}
          event={selectedEvent}
          refreshing={loading}
          note={{
            draft: props.noteDraft,
            saving: props.noteSaving,
            error: props.noteError,
            setDraft: props.setNoteDraft,
            onSave: props.onSaveNote,
          }}
          onBack={onBack}
          onClose={onClose}
          onEdit={props.onEdit}
          onDelete={props.onDelete}
          onOpenTask={onOpenTask}
          onCopyMeetingLink={props.onCopyMeetingLink}
        />
      );
    }

    if (!selectedTask) return null;
    return (
      <CalendarTaskDetails
        theme={theme}
        copy={copy}
        task={selectedTask}
        onBack={onBack}
        onClose={onClose}
        onOpenTask={onOpenTask}
      />
    );
  };

  return (
    <aside
      className={`calendar-event-inspector flex h-full min-h-0 w-full flex-col overflow-hidden ${workspace.surface} ${workspace.border}`}
    >
      {renderContent()}
    </aside>
  );
}
