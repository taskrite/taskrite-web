import React from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { addDays, addMonths } from 'date-fns';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useAsyncScope, useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '@/lib/auth/workspaceAuthorizationEvents';
import CalendarInspectorDialog from '../components/CalendarInspectorDialog';
import CalendarInvitations from '../components/CalendarInvitations';
import CalendarPlanModal from '../components/CalendarPlanModal';
import CalendarSchedule from '../components/CalendarSchedule';
import CalendarSideRail from '../components/CalendarSideRail';
import CalendarToolbar from '../components/CalendarToolbar';
import '../components/calendarWorkspace.css';
import { useCalendarData } from '../hooks/useCalendarData';
import { useCalendarInspector } from '../hooks/useCalendarInspector';
import { useCalendarRealtime } from '../hooks/useCalendarRealtime';
import { useCalendarUrlSync, useEventLink, useNewEventLink } from '../hooks/useCalendarUrl';
import { useCalendarView } from '../hooks/useCalendarView';
import { useEventEditor } from '../hooks/useEventEditor';
import { useEventMutations } from '../hooks/useEventMutations';
import { useEventNote } from '../hooks/useEventNote';
import { useInvitationResponses } from '../hooks/useInvitationResponses';
import { useMutationGuard } from '../hooks/useMutationGuard';
import { usePlannerFilters } from '../hooks/usePlannerFilters';
import { useSprintMarkers } from '../hooks/useSprintMarkers';
import type { CalendarTab } from '../types';
import { getDateRange, moveAnchorDate } from '../utils/calendarHelpers';
import { buildCalendarCopy } from '../utils/copy';
import { formatCalendarRangeLabel } from '../utils/dateLabels';
import { EVENT_TYPES, PRIORITY_OPTIONS, STATUS_OPTIONS, VISIBILITY_OPTIONS, plannedStartOn } from '../utils/eventForm';
import { buildFilterChips, toCalendarFilter } from '../utils/plannerFilters';
import { isAccessDenied } from '../utils/requestErrors';

function CalendarPlanner({ identity }: { identity: string }) {
  const scope = useAsyncScope(identity);
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const { currentProductId, currentProduct } = useProduct();
  const { addNotification } = useNotification();
  const { locale } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const copy = React.useMemo(() => buildCalendarCopy(locale), [locale]);

  const [tab, setTab] = React.useState<CalendarTab>(() =>
    searchParams.get('tab') === 'invitations' ? 'invitations' : 'calendar',
  );
  const { view, setView, desktopView, mobileView } = useCalendarView(searchParams);
  const [anchorDate, setAnchorDate] = React.useState(() => new Date());
  const { filters, setFilters, searchInput, setSearchInput, clearFilters, clearFilter } =
    usePlannerFilters(searchParams);
  const filterChips = React.useMemo(() => buildFilterChips(filters, copy), [filters, copy]);

  const guard = useMutationGuard(scope);
  const inspector = useCalendarInspector(scope, currentProductId);
  const { openEvent: inspectEvent, closeAll: closeInspector } = inspector;
  const editor = useEventEditor(currentProductId);
  const { openNewAt, reset: resetEditor } = editor;

  const handleDenied = React.useCallback(() => {
    guard.revoke();
    closeInspector();
    resetEditor();
  }, [guard, closeInspector, resetEditor]);

  const range = React.useMemo(() => getDateRange(anchorDate, view), [anchorDate, view]);
  const query = React.useMemo(
    () => (currentProductId ? toCalendarFilter(currentProductId, range, filters, view) : null),
    [currentProductId, filters, range, view],
  );
  const data = useCalendarData(scope, query, handleDenied);
  const { events, tasks, loadPlanner, loadInvitations, loadUsers } = data;
  const denied = isAccessDenied(data.plannerError?.status);
  const sprintMarkers = useSprintMarkers(currentProductId, locale);

  const refreshAll = React.useCallback(() => {
    void loadPlanner();
    void loadInvitations();
    void loadUsers();
  }, [loadPlanner, loadInvitations, loadUsers]);
  useCalendarRealtime({
    scope,
    productId: currentProductId,
    inspector,
    loadPlanner,
    loadInvitations,
    refreshAll,
  });

  const openEvent = React.useCallback(
    (id: number) => {
      if (!denied) inspectEvent(id);
    },
    [denied, inspectEvent],
  );
  const openLinkedEvent = React.useCallback(
    (id: number) => {
      setTab('calendar');
      openEvent(id);
    },
    [openEvent],
  );
  const url = { searchParams, setSearchParams, productId: currentProductId };
  useCalendarUrlSync({ ...url, tab, desktopView, mobileView, filters });
  useNewEventLink(url, editor.openNew);
  useEventLink(url, openLinkedEvent);

  const { saving, submitEvent, deleteEvent } = useEventMutations({
    productId: currentProductId,
    copy,
    denied,
    guard,
    editor,
    inspector,
    loadPlanner,
    loadInvitations,
  });
  const note = useEventNote({ copy, denied, guard, inspector });
  const invitationResponses = useInvitationResponses({ copy, denied, guard, loadInvitations });

  // The drawer gives focus back to what opened it; when that is gone, the period heading takes it.
  const dateHeading = React.useRef<HTMLHeadingElement>(null);
  const wasInspectorOpen = React.useRef(false);
  React.useLayoutEffect(() => {
    const restore = wasInspectorOpen.current && !inspector.isOpen;
    wasInspectorOpen.current = inspector.isOpen;
    if (!restore) return;
    const frame = requestAnimationFrame(() => {
      if (document.activeElement === document.body) dateHeading.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [inspector.isOpen]);

  const previousView = React.useRef(view);
  React.useLayoutEffect(() => {
    if (previousView.current !== view) closeInspector();
    previousView.current = view;
  }, [view, closeInspector]);

  const shiftPeriod = (direction: 'prev' | 'next') => {
    closeInspector();
    setAnchorDate(current => moveAnchorDate(current, direction, view));
  };

  const shiftSelectedDay = (offset: number) => {
    const day = addDays(inspector.selectedDate ?? anchorDate, offset);
    inspector.openDay(day);
    setAnchorDate(day);
  };

  const createEventOn = (day: Date, preserveTime = false) => openNewAt(preserveTime ? day : plannedStartOn(day));

  const openTaskPage = () => {
    const taskId = inspector.event?.relatedTaskId ?? inspector.task?.id;
    if (!taskId) return;
    const params = new URLSearchParams(location.search);
    params.set('taskId', String(taskId));
    params.set('taskDrawer', '1');
    navigate({ pathname: location.pathname, search: `?${params.toString()}` });
  };

  const copyMeetingLink = async () => {
    const meetingUrl = inspector.event?.meetingUrl;
    if (!meetingUrl) {
      addNotification(copy.meetingLinkUnavailable, 'warning');
      return;
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(meetingUrl);
        addNotification(copy.meetingLinkCopied, 'success');
      } else {
        addNotification(meetingUrl, 'info');
      }
    } catch (requestError) {
      addNotification(getApiErrorMessage(requestError, { locale, operation: 'calendar.manage' }), 'error');
    }
  };

  return (
    <div
      className={`calendar-workspace h-full overflow-y-auto ${theme === 'dark' ? 'calendar-dark' : ''} ${workspace.pageBg}`}
    >
      <div className="w-full px-4 py-4 sm:px-6">
        <div className="flex flex-col gap-4">
          <CalendarToolbar
            theme={theme}
            copy={copy}
            productName={currentProduct || 'Workspace'}
            rangeLabel={formatCalendarRangeLabel(anchorDate, view, copy)}
            view={view}
            tab={tab}
            invitationCount={data.invitations.filter(item => item.invitationStatus === 'Pending').length}
            setView={setView}
            setTab={next => {
              closeInspector();
              setTab(next);
            }}
            onPrevious={() => shiftPeriod('prev')}
            onNext={() => shiftPeriod('next')}
            onToday={() => {
              closeInspector();
              setAnchorDate(new Date());
            }}
            onCreate={editor.openNew}
            onRefresh={refreshAll}
            denied={denied}
            dateHeading={dateHeading}
            search={searchInput}
            setSearch={setSearchInput}
            filters={filters}
            setFilters={setFilters}
            statuses={STATUS_OPTIONS}
            priorities={PRIORITY_OPTIONS}
            eventTypes={EVENT_TYPES}
            chips={filterChips}
            onRemoveChip={clearFilter}
            onClear={clearFilters}
          />
          <div className="calendar-workspace-surface">
            <div className={`calendar-workspace-layout ${tab === 'calendar' ? 'has-rail' : ''}`}>
              {tab === 'calendar' ? (
                <CalendarSideRail
                  copy={copy}
                  anchorDate={anchorDate}
                  selectedDate={inspector.selectedDate}
                  events={events}
                  tasks={tasks}
                  sources={filters}
                  onToggleSource={(key, value) => setFilters(current => ({ ...current, [key]: value }))}
                  onPickDay={day => {
                    setAnchorDate(day);
                    inspector.openDay(day);
                  }}
                  onShiftMonth={direction => {
                    closeInspector();
                    setAnchorDate(current => addMonths(current, direction));
                  }}
                  onOpenEvent={openEvent}
                  onOpenTask={inspector.openTask}
                />
              ) : null}
              <div className="calendar-main-schedule">
                {tab === 'calendar' ? (
                  <CalendarSchedule
                    theme={theme}
                    copy={copy}
                    view={view}
                    anchorDate={anchorDate}
                    selectedDate={inspector.selectedDate}
                    events={events}
                    tasks={tasks}
                    agendaItems={data.agendaItems}
                    sprintMarkers={sprintMarkers}
                    loading={data.loading}
                    error={data.plannerError}
                    agendaFailed={data.agendaError}
                    filtered={filterChips.length > 0}
                    onRetry={() => void loadPlanner()}
                    onClearFilters={clearFilters}
                    onOpenEvent={openEvent}
                    onOpenTask={inspector.openTask}
                    onSelectDay={inspector.openDay}
                    onCreateEventDay={createEventOn}
                  />
                ) : (
                  <CalendarInvitations
                    theme={theme}
                    copy={copy}
                    items={data.invitations}
                    loading={data.invitationsLoading}
                    error={data.invitationError}
                    busyEventId={invitationResponses.busyEventId}
                    onRetry={denied ? refreshAll : () => void loadInvitations()}
                    onRespond={(invitation, status) => void invitationResponses.respond(invitation, status)}
                    onOpenDetails={invitation => openEvent(invitation.eventId)}
                  />
                )}
              </div>
              {inspector.isOpen ? (
                <CalendarInspectorDialog
                  theme={theme}
                  copy={copy}
                  inspector={inspector}
                  events={events}
                  tasks={tasks}
                  noteSaving={note.saving}
                  onSaveNote={() => void note.save()}
                  onEditEvent={editor.openExisting}
                  onOpenEvent={openEvent}
                  onOpenTaskPage={openTaskPage}
                  onCopyMeetingLink={() => void copyMeetingLink()}
                  onShiftDay={shiftSelectedDay}
                  onCreateEvent={createEventOn}
                />
              ) : null}
            </div>
          </div>

          <ConfirmationDialog
            open={inspector.confirmingDelete && Boolean(inspector.event)}
            theme={theme}
            title={copy.deleteEventTitle}
            description={copy.deleteEventDescription}
            objectName={inspector.event?.title}
            confirmLabel={copy.delete}
            onCancel={() => inspector.setConfirmingDelete(false)}
            onConfirm={deleteEvent}
          />
          <CalendarPlanModal
            submitError={editor.submitError}
            theme={theme}
            copy={copy}
            open={editor.open}
            onClose={() => {
              if (!saving) editor.close();
            }}
            onSubmit={() => void submitEvent()}
            saving={saving}
            editing={Boolean(editor.eventId)}
            form={editor.form}
            setForm={editor.setForm}
            tasks={tasks}
            users={data.users}
            directoryError={data.usersError ? copy.directoryLoadFailed : undefined}
            onRetryDirectory={() => void loadUsers()}
            eventTypes={EVENT_TYPES}
            visibilityOptions={VISIBILITY_OPTIONS}
            priorityOptions={PRIORITY_OPTIONS}
            statusOptions={STATUS_OPTIONS}
          />
        </div>
      </div>
    </div>
  );
}

/** Remounts the planner when the workspace or the person's permissions change, so nothing old stays on screen. */
export default function ScopedCalendarPlanner() {
  const { currentProductId } = useProduct();
  const workspace = useWorkspaceAsyncScope();
  const [revision, setRevision] = React.useState(0);
  React.useEffect(() => {
    const invalidate = (event: Event) => {
      const productId = (event as CustomEvent<{ productId?: number }>).detail?.productId;
      if (productId === undefined || productId === currentProductId) setRevision(value => value + 1);
    };
    window.addEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidate);
    return () => window.removeEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidate);
  }, [currentProductId]);
  const identity = `${workspace.key}:${revision}`;
  return <CalendarPlanner key={identity} identity={identity} />;
}
