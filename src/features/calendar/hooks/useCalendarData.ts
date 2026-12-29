import React from 'react';
import { useAsyncScope, useLatestRequest } from '@/hooks/useAsyncScope';
import {
  fetchCalendarAgenda,
  fetchCalendarEvents,
  fetchCalendarInvitations,
  fetchCalendarTasks,
  fetchProductUsersForCalendar,
} from '../api/calendarApi';
import type {
  CalendarAgendaItem,
  CalendarEventSummary,
  CalendarFilter,
  CalendarInvitation,
  CalendarTaskItem,
  ProductUserOption,
} from '../types';
import { calendarErrorStatus, isAccessDenied, type CalendarRequestError } from '../utils/requestErrors';

export function useCalendarData(
  scope: ReturnType<typeof useAsyncScope>,
  filter: CalendarFilter | null,
  onDenied: () => void,
) {
  const productId = filter?.productId;
  const planner = useLatestRequest(scope);
  const inbox = useLatestRequest(scope);
  const directory = useLatestRequest(scope);
  const denied = React.useRef(false);
  const [events, setEvents] = React.useState<CalendarEventSummary[]>([]);
  const [tasks, setTasks] = React.useState<CalendarTaskItem[]>([]);
  const [agendaItems, setAgendaItems] = React.useState<CalendarAgendaItem[]>([]);
  const [invitations, setInvitations] = React.useState<CalendarInvitation[]>([]);
  const [users, setUsers] = React.useState<ProductUserOption[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [invitationsLoading, setInvitationsLoading] = React.useState(true);
  const [plannerError, setPlannerError] = React.useState<CalendarRequestError | null>(null);
  const [invitationError, setInvitationError] = React.useState<CalendarRequestError | null>(null);
  const [usersError, setUsersError] = React.useState<CalendarRequestError | null>(null);
  const [agendaError, setAgendaError] = React.useState(false);

  const loadInvitations = React.useCallback(async () => {
    if (!productId || denied.current) return;
    const request = inbox.begin();
    setInvitationsLoading(true);
    try {
      const items = await fetchCalendarInvitations(productId, request.signal);
      if (!request.isCurrent()) return;
      setInvitations(items);
      setInvitationError(null);
    } catch (error) {
      if (!request.isCurrent()) return;
      setInvitations([]);
      setInvitationError({ status: calendarErrorStatus(error) });
    } finally {
      if (request.isCurrent()) setInvitationsLoading(false);
    }
  }, [inbox, productId]);

  const loadUsers = React.useCallback(async () => {
    if (!productId || denied.current) return;
    const request = directory.begin();
    try {
      const items = await fetchProductUsersForCalendar(productId, request.signal);
      if (!request.isCurrent()) return;
      setUsers(items);
      setUsersError(null);
    } catch (error) {
      if (!request.isCurrent()) return;
      setUsers([]);
      setUsersError({ status: calendarErrorStatus(error) });
    }
  }, [directory, productId]);

  const loadPlanner = React.useCallback(async () => {
    if (!filter) {
      setLoading(false);
      return;
    }
    const request = planner.begin();
    setLoading(true);
    if (!denied.current) setPlannerError(null);
    const read = <T>(result: Promise<T>) =>
      result.catch(error => {
        const status = calendarErrorStatus(error);
        if (request.isCurrent() && isAccessDenied(status)) {
          denied.current = true;
          planner.cancel();
          inbox.cancel();
          directory.cancel();
          setEvents([]);
          setTasks([]);
          setAgendaItems([]);
          setInvitations([]);
          setUsers([]);
          setLoading(false);
          setInvitationsLoading(false);
          setInvitationError({ status });
          setUsersError(null);
          setPlannerError({ status });
          setAgendaError(false);
          onDenied();
        }
        throw error;
      });
    const [eventResult, taskResult, agendaResult] = await Promise.allSettled([
      read(fetchCalendarEvents(filter, request.signal)),
      read(fetchCalendarTasks(filter, request.signal)),
      read(fetchCalendarAgenda(filter, request.signal)),
    ]);
    if (!request.isCurrent()) return;
    if (eventResult.status === 'rejected' || taskResult.status === 'rejected') {
      const failed = [eventResult, taskResult].find(result => result.status === 'rejected');
      setEvents([]);
      setTasks([]);
      setAgendaItems([]);
      if (!denied.current) setPlannerError({ status: calendarErrorStatus(failed?.reason) });
    } else {
      // The agenda is optional: without it the page builds the list from the events and tasks.
      const recovering = denied.current;
      denied.current = false;
      setPlannerError(null);
      setEvents(eventResult.value);
      setTasks(taskResult.value);
      setAgendaItems(agendaResult.status === 'fulfilled' ? agendaResult.value : []);
      setAgendaError(agendaResult.status === 'rejected');
      if (recovering) {
        void loadInvitations();
        void loadUsers();
      }
    }
    setLoading(false);
  }, [filter, planner, inbox, directory, loadInvitations, loadUsers, onDenied]);

  React.useEffect(() => {
    void loadPlanner();
    return planner.cancel;
  }, [loadPlanner, planner]);
  React.useEffect(() => {
    void loadInvitations();
    void loadUsers();
  }, [loadInvitations, loadUsers]);

  return {
    events,
    tasks,
    agendaItems,
    invitations,
    users,
    loading,
    invitationsLoading,
    plannerError,
    invitationError,
    usersError,
    agendaError,
    loadPlanner,
    loadInvitations,
    loadUsers,
  };
}
