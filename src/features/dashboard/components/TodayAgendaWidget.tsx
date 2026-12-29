import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import EventNoteOutlinedIcon from '@/components/icons/material/EventNoteOutlined';
import { getT } from '@/i18n';
import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import { fetchCalendarAgenda, fetchCalendarInvitations } from '@/features/calendar/api/calendarApi';
import type { CalendarAgendaItem } from '@/features/calendar/types';
import { DashboardCard, DashboardEmpty } from './DashboardCard';

const MAX_ROWS = 5;
type Props = {
  locale: 'tr' | 'en';
  productId?: number;
  canOpenCalendar: boolean;
  onOpenTask?: (taskId: string) => void;
  /** Changes whenever the dashboard refreshes, so the agenda refreshes with it. */
  refreshKey?: unknown;
};
type State = { status: 'loading' | 'ready' | 'error'; items: CalendarAgendaItem[]; pendingInvitations: number };

function todayRange(now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  end.setMilliseconds(-1);
  return { start, end };
}

/** Today's meetings and dated tasks from the calendar, plus invitations still waiting for an answer. */
export function TodayAgendaWidget({ locale, productId, canOpenCalendar, onOpenTask, refreshKey }: Props) {
  const t = React.useCallback(
    (key: string, params?: Record<string, string | number>) => getT(locale)(`dashboardEnterprise.${key}`, params),
    [locale],
  );
  const navigate = useNavigate();
  const [state, setState] = React.useState<State>({ status: 'loading', items: [], pendingInvitations: 0 });
  const [attempt, setAttempt] = React.useState(0);
  const enabled = Boolean(productId) && canOpenCalendar;

  React.useEffect(() => {
    if (!enabled || !productId) return;
    const controller = new AbortController();
    const { start, end } = todayRange();
    setState(current => ({ ...current, status: current.status === 'ready' ? 'ready' : 'loading' }));
    Promise.allSettled([
      fetchCalendarAgenda(
        {
          productId,
          startDate: start.toISOString(),
          endDate: end.toISOString(),
          includeMyEvents: true,
          includeAssignedTasks: true,
          includeDepartmentEvents: false,
        },
        controller.signal,
      ),
      fetchCalendarInvitations(productId, controller.signal),
    ]).then(([agenda, invitations]) => {
      if (controller.signal.aborted) return;
      if (agenda.status === 'rejected') {
        setState({ status: 'error', items: [], pendingInvitations: 0 });
        return;
      }
      const items = [...agenda.value].sort(
        (a, b) =>
          Number(b.allDay) - Number(a.allDay) ||
          +parseBusinessTimestamp(a.startDateTime) - +parseBusinessTimestamp(b.startDateTime),
      );
      const pending =
        invitations.status === 'fulfilled'
          ? invitations.value.filter(
              item => item.invitationStatus === 'Pending' && +parseBusinessTimestamp(item.endDateTime) >= Date.now(),
            ).length
          : 0;
      setState({ status: 'ready', items, pendingInvitations: pending });
    });
    return () => controller.abort();
  }, [enabled, productId, attempt, refreshKey]);

  const timeFormat = React.useMemo(
    () =>
      new Intl.DateTimeFormat(locale === 'tr' ? 'tr-TR' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      }),
    [locale],
  );
  const dayLabel = React.useMemo(
    () =>
      new Intl.DateTimeFormat(locale === 'tr' ? 'tr-TR' : 'en-US', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }).format(new Date()),
    [locale],
  );
  const action = canOpenCalendar ? (
    <Link className="de-text-action" to="/crm/calendar">
      {t('agendaOpen')} ↗
    </Link>
  ) : undefined;

  const openItem = (item: CalendarAgendaItem) => {
    const taskId = item.source === 'task' ? item.id : item.relatedTaskId;
    if (item.source === 'task' && taskId && onOpenTask) onOpenTask(String(taskId));
    else if (item.source === 'event') navigate(`/crm/calendar?eventId=${item.id}`);
    else navigate('/crm/calendar');
  };

  const renderBody = () => {
    if (!enabled) return <DashboardEmpty title={t('agendaEmpty')} icon={<EventNoteOutlinedIcon />} />;
    if (state.status === 'loading') {
      return (
        <div className="de-agenda" aria-busy="true" aria-label={t('agendaTitle')}>
          {[0, 1, 2].map(index => (
            <div key={index} className="de-skeleton-row" />
          ))}
        </div>
      );
    }
    if (state.status === 'error') {
      return (
        <DashboardEmpty
          title={t('agendaError')}
          icon={<EventNoteOutlinedIcon />}
          action={{ label: t('agendaRetry'), onClick: () => setAttempt(value => value + 1) }}
        />
      );
    }
    if (!state.items.length) {
      return (
        <DashboardEmpty title={t('agendaEmpty')} description={t('agendaEmptyHint')} icon={<EventNoteOutlinedIcon />} />
      );
    }
    return (
      <ul className="de-agenda">
        {state.items.slice(0, MAX_ROWS).map(item => (
          <AgendaRow
            key={`${item.source}-${item.id}`}
            item={item}
            time={item.allDay ? t('agendaAllDay') : timeFormat.format(parseBusinessTimestamp(item.startDateTime))}
            taskLabel={t('agendaTask')}
            onOpen={() => openItem(item)}
          />
        ))}
        {state.items.length > MAX_ROWS && (
          <li className="de-agenda-more">{t('agendaMore', { count: state.items.length - MAX_ROWS })}</li>
        )}
      </ul>
    );
  };

  return (
    <DashboardCard
      title={t('agendaTitle')}
      subtitle={t('agendaHint', { date: dayLabel })}
      icon={<EventNoteOutlinedIcon />}
      action={action}
    >
      {renderBody()}
      {state.status === 'ready' && state.pendingInvitations > 0 && (
        <div className="de-agenda-invites" role="status">
          <span>
            {state.pendingInvitations === 1
              ? t('invitationsPendingOne')
              : t('invitationsPending', { count: state.pendingInvitations })}
          </span>
          {canOpenCalendar && <Link to="/crm/calendar?tab=invitations">{t('agendaOpen')} ↗</Link>}
        </div>
      )}
    </DashboardCard>
  );
}

type AgendaRowProps = { item: CalendarAgendaItem; time: string; taskLabel: string; onOpen: () => void };

function AgendaRow({ item, time, taskLabel, onOpen }: AgendaRowProps) {
  const end = parseBusinessTimestamp(item.endDateTime || item.startDateTime);
  const isPast = !item.allDay && +end < Date.now();
  const style = item.color ? ({ '--de-agenda-color': item.color } as React.CSSProperties) : undefined;
  return (
    <li data-past={isPast}>
      <button type="button" onClick={onOpen}>
        <span className="de-agenda-time">{time}</span>
        <span className="de-agenda-bar" style={style} aria-hidden="true" />
        <span className="de-agenda-main">
          <strong>{item.title}</strong>
          {item.source === 'task' && <small>{taskLabel}</small>}
        </span>
      </button>
    </li>
  );
}
