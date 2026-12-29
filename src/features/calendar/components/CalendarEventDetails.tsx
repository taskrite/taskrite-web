import React from 'react';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import MoreHoriz from '@/components/icons/material/MoreHoriz';
import { EnterpriseMetaPill, EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { CalendarEventDetail, CalendarParticipant, ThemeMode } from '../types';
import { codeLabel, invitationStatusLabel, type CalendarCopy } from '../utils/copy';
import { formatCalendarDate, formatCalendarDateTime } from '../utils/dateLabels';
import { buildEventActivity } from '../utils/eventActivity';
import { ClockIcon, LinkIcon, PinIcon, UsersIcon } from './CalendarIcons';
import { InspectorBackButton, InspectorCloseButton } from './InspectorButtons';
import { TaskPriority } from './presentation';

/** What every part of the event panel needs to draw itself. */
type SectionProps = { theme: ThemeMode; copy: CalendarCopy; event: CalendarEventDetail };

export type EventNoteEditor = {
  draft: string;
  saving?: boolean;
  error?: string;
  setDraft: React.Dispatch<React.SetStateAction<string>>;
  onSave: () => void;
};

type Props = SectionProps & {
  /** The event is being reloaded; the loaded version stays visible. */
  refreshing: boolean;
  note: EventNoteEditor;
  onBack?: () => void;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onOpenTask: () => void;
  onCopyMeetingLink: () => void;
};

function SectionTitle({ title, theme }: { title: string; theme: ThemeMode }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div>
      <p className={`text-[11px] font-semibold uppercase tracking-[0.18em] ${workspace.textMuted}`}>{title}</p>
    </div>
  );
}

function ParticipantAvatar({ name, theme }: { name: string; theme: ThemeMode }) {
  const workspace = getWorkspaceStyles(theme);
  const initials = (name || '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div
      className={`inline-flex h-9 w-9 text-xs items-center justify-center rounded-lg border font-semibold ${workspace.badgeAccent}`}
    >
      {initials || '?'}
    </div>
  );
}

function EventActions({
  theme,
  copy,
  event,
  onBack,
  onClose,
  onEdit,
  onDelete,
}: SectionProps & Pick<Props, 'onBack' | 'onClose' | 'onEdit' | 'onDelete'>) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        {onBack ? <InspectorBackButton label={copy.previous} onClick={onBack} /> : null}
        <InspectorCloseButton label={copy.close} onClick={onClose} />
      </div>
      <div className="flex items-center gap-2">
        {event.canEdit ? (
          <button
            type="button"
            onClick={onEdit}
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${workspace.buttonSecondary}`}
          >
            {copy.edit}
          </button>
        ) : null}
        {event.canDelete ? (
          <Menu as="div" className="calendar-detail-menu">
            <MenuButton className="calendar-button calendar-icon-button" aria-label={copy.moreActions}>
              <MoreHoriz fontSize="small" />
            </MenuButton>
            <MenuItems className="calendar-detail-menu-items">
              <MenuItem>
                <button type="button" className="calendar-delete-action" onClick={onDelete}>
                  {copy.delete}
                </button>
              </MenuItem>
            </MenuItems>
          </Menu>
        ) : null}
      </div>
    </div>
  );
}

function EventSummary({ theme, copy, event }: SectionProps) {
  const workspace = getWorkspaceStyles(theme);
  const boundary = (value: string) =>
    event.allDay ? formatCalendarDate(value, copy, { dateStyle: 'long' }) : formatCalendarDateTime(value, copy);

  return (
    <div className="min-w-0">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className={`break-words text-xl font-semibold tracking-normal ${workspace.textPrimary}`}>
            {event.title}
          </h2>
          <div className={`mt-2 grid gap-1.5 text-[13px] ${workspace.textSecondary}`}>
            <div className="flex min-w-0 items-center gap-2">
              <ClockIcon />
              <span className="min-w-0 break-words">
                {boundary(event.startDateTime)} &ndash; {boundary(event.endDateTime)}
              </span>
            </div>
            <div className="flex min-w-0 items-center gap-2">
              <UsersIcon />
              <span className="min-w-0 truncate">{event.ownerName || '-'}</span>
            </div>
            <p className="break-words">
              {copy.displayTimezone}: {Intl.DateTimeFormat().resolvedOptions().timeZone}
            </p>
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <EnterpriseStatusBadge theme={theme} tone="info" dot>
          {codeLabel(copy, 'eventType', event.eventType)}
        </EnterpriseStatusBadge>
        {event.priority ? <TaskPriority priority={event.priority} localeCode={copy.localeCode} /> : null}
        {event.status ? (
          <EnterpriseStatusBadge theme={theme} tone="neutral">
            {codeLabel(copy, 'status', event.status)}
          </EnterpriseStatusBadge>
        ) : null}
        <EnterpriseMetaPill theme={theme}>{codeLabel(copy, 'visibility', event.visibility)}</EnterpriseMetaPill>
        {event.allDay && <EnterpriseMetaPill theme={theme}>{copy.formAllDay}</EnterpriseMetaPill>}
      </div>
    </div>
  );
}

function ParticipantRow({
  theme,
  copy,
  participant,
}: Pick<SectionProps, 'theme' | 'copy'> & { participant: CalendarParticipant }) {
  const workspace = getWorkspaceStyles(theme);
  const response = invitationStatusLabel(copy, participant.invitationStatus);
  return (
    <div className="flex items-center gap-3">
      <ParticipantAvatar name={participant.displayName} theme={theme} />
      <div className="min-w-0 flex-1">
        <div className={`truncate text-sm font-semibold ${workspace.textPrimary}`}>{participant.displayName}</div>
        <div className={`truncate text-xs ${workspace.textSecondary}`}>{participant.email || response}</div>
      </div>
      <EnterpriseStatusBadge theme={theme} tone={participant.isOrganizer ? 'info' : 'neutral'}>
        {participant.isOrganizer ? copy.organizer : response}
      </EnterpriseStatusBadge>
    </div>
  );
}

function EventParticipants({ theme, copy, event }: SectionProps) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <section className="space-y-3">
      <SectionTitle title={copy.formParticipants} theme={theme} />
      <div className="space-y-2">
        {event.participants.length === 0 ? (
          <p className={`text-sm ${workspace.textSecondary}`}>{copy.noParticipantsSelected}</p>
        ) : null}
        {event.participants.map(participant => (
          <ParticipantRow key={participant.id} theme={theme} copy={copy} participant={participant} />
        ))}
      </div>
    </section>
  );
}

function EventFacts({ theme, copy, event, onCopyMeetingLink }: SectionProps & Pick<Props, 'onCopyMeetingLink'>) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <section className="space-y-3">
      <SectionTitle title={copy.detail} theme={theme} />
      <div className="space-y-3 text-sm">
        <div>
          <div className={`text-[13px] font-medium ${workspace.textLabel}`}>{copy.formDescription}</div>
          <p className={`mt-1 leading-6 ${workspace.textSecondary}`}>
            {event.description || copy.noDescriptionProvided}
          </p>
        </div>
        {event.location ? (
          <div className="flex items-center gap-2">
            <PinIcon />
            <span className={workspace.textSecondary}>{event.location}</span>
          </div>
        ) : null}
        {event.meetingUrl ? (
          <button
            type="button"
            onClick={onCopyMeetingLink}
            className={`inline-flex items-center gap-2 text-sm font-semibold ${workspace.textPrimary}`}
          >
            <LinkIcon />
            <span className="break-all text-left">{event.meetingUrl}</span>
          </button>
        ) : null}
      </div>
    </section>
  );
}

function RelatedTask({ theme, copy, event, onOpenTask }: SectionProps & Pick<Props, 'onOpenTask'>) {
  const workspace = getWorkspaceStyles(theme);
  if (!event.relatedTaskId) return null;
  return (
    <section className={`rounded-md border p-4 ${workspace.surfaceSoft}`}>
      <SectionTitle title={copy.relatedTask} theme={theme} />
      <div className="mt-3">
        <div className={`text-sm font-semibold ${workspace.textPrimary}`}>
          {event.relatedTaskTitle || event.relatedTaskId}
        </div>
        <button
          type="button"
          onClick={onOpenTask}
          className={`mt-3 rounded-md border px-3 py-2 text-sm font-semibold ${workspace.buttonSecondary}`}
        >
          {copy.openTask}
        </button>
      </div>
    </section>
  );
}

function EventNotes({ theme, copy, event, refreshing, note }: SectionProps & Pick<Props, 'refreshing' | 'note'>) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <details className={`group rounded-md border ${workspace.surfaceSoft}`}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
        <span>
          <span className={`block text-sm font-semibold ${workspace.textPrimary}`}>{copy.notes}</span>
          <span className={`mt-0.5 block text-xs ${workspace.textSecondary}`}>
            {event.notes.length > 0 ? `${event.notes.length}` : copy.noNotesYet}
          </span>
        </span>
        <span className={`text-xs font-semibold ${workspace.textMuted}`}>+</span>
      </summary>
      <div className={`border-t px-4 py-3 ${workspace.border}`}>
        <textarea
          value={note.draft}
          onChange={change => note.setDraft(change.target.value)}
          aria-label={copy.notes}
          aria-describedby={note.error ? 'calendar-note-error' : undefined}
          rows={3}
          className={`w-full resize-none rounded-md border px-3 py-2 text-sm ${workspace.input}`}
        />
        {note.error && (
          <p role="alert" id="calendar-note-error" className="calendar-form-error">
            {note.error}
          </p>
        )}
        <div className="mt-3 flex justify-end">
          <button
            type="button"
            onClick={note.onSave}
            disabled={note.saving || refreshing || !note.draft.trim()}
            className="calendar-primary"
          >
            {note.saving ? copy.savingPlan : copy.addNote}
          </button>
        </div>
      </div>
    </details>
  );
}

function EventActivityTimeline({ theme, copy, event }: SectionProps) {
  const workspace = getWorkspaceStyles(theme);
  const activity = React.useMemo(() => buildEventActivity(event, copy), [copy, event]);
  return (
    <details className={`group rounded-md border ${workspace.surfaceSoft}`}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
        <span className={`text-sm font-semibold ${workspace.textPrimary}`}>{copy.activityTimeline}</span>
        <span className={`text-xs font-semibold ${workspace.textMuted}`}>{activity.length}</span>
      </summary>
      <div className={`space-y-3 border-t px-4 py-3 ${workspace.border}`}>
        {activity.length === 0 && <p className={`text-xs ${workspace.textSecondary}`}>{copy.noRecordedActivity}</p>}
        {activity.map((item, index) => (
          <div key={item.key} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={`mt-1 inline-flex h-2.5 w-2.5 rounded-full ${index === 0 ? 'bg-blue-500' : 'bg-slate-400'}`}
              />
              {index < activity.length - 1 ? <span className={`mt-2 h-full w-px ${workspace.borderStrong}`} /> : null}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className={`text-sm font-semibold ${workspace.textPrimary}`}>{item.title}</div>
                <div className={`text-xs ${workspace.textSecondary}`}>{formatCalendarDateTime(item.time, copy)}</div>
              </div>
              <div className={`mt-1 text-xs font-medium ${workspace.textMuted}`}>{item.meta}</div>
              <p className={`mt-2 text-sm ${workspace.textSecondary}`}>{item.body}</p>
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}

/** The full event: schedule, participants, details, notes and activity. */
export default function CalendarEventDetails(props: Props) {
  const { theme, copy, event, refreshing } = props;
  const workspace = getWorkspaceStyles(theme);
  const section = { theme, copy, event };

  return (
    <div className={`flex min-h-0 flex-1 flex-col ${workspace.pageAltBg}`} aria-busy={refreshing}>
      <div className={`sticky top-0 z-10 border-b px-4 py-4 ${workspace.headerSurface}`}>
        <EventActions
          {...section}
          onBack={props.onBack}
          onClose={props.onClose}
          onEdit={props.onEdit}
          onDelete={props.onDelete}
        />
        <EventSummary {...section} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="space-y-5">
          <EventParticipants {...section} />
          <EventFacts {...section} onCopyMeetingLink={props.onCopyMeetingLink} />
          <RelatedTask {...section} onOpenTask={props.onOpenTask} />
          <EventNotes {...section} refreshing={refreshing} note={props.note} />
          <EventActivityTimeline {...section} />
        </div>
      </div>
    </div>
  );
}
