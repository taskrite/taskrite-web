import { ensureApiSuccess } from '@/lib/api/apiErrors';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { field, list, text } from '@/lib/api/payload';
import type {
  CalendarAgendaItem,
  CalendarEventDetail,
  CalendarEventPayload,
  CalendarEventSummary,
  CalendarFilter,
  CalendarInvitation,
  CalendarNotePayload,
  CalendarTaskItem,
  InvitationStatus,
  ProductUserOption,
} from '../types';

export async function fetchCalendarDepartments(productId: number, search: string) {
  const query = new URLSearchParams({ page: '1', pageSize: '50', search });
  const data = await parseResponse<unknown>(await authFetch(`${API_URLS.productDepartments(productId)}?${query}`));
  const items = Array.isArray(data) ? data : list(data, 'departments');
  return items
    .map(item => ({ id: Number(field(item, 'id', 'Id', 'ID')), name: text(item, ['name', 'Name']) }))
    .filter(item => item.id > 0 && item.name);
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null | string[]>) {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value == null) return;
    if (Array.isArray(value)) {
      value.filter(Boolean).forEach(item => searchParams.append(key, String(item)));
      return;
    }
    searchParams.set(key, String(value));
  });

  const queryString = searchParams.toString();
  return queryString ? `?${queryString}` : '';
}

/** The browser's time zone; the server uses it to tell which days the period covers. */
const viewerTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The form holds local wall time. An event with a time is a moment, so it is sent as one; all-day events keep their days. */
function withMoments<T extends Pick<CalendarEventPayload, 'allDay' | 'startDateTime' | 'endDateTime'>>(payload: T): T {
  if (payload.allDay) return payload;
  const moment = (value: string) => (Number.isNaN(Date.parse(value)) ? value : new Date(value).toISOString());
  return { ...payload, startDateTime: moment(payload.startDateTime), endDateTime: moment(payload.endDateTime) };
}

/** Period and filters of the event and agenda endpoints. */
function scheduleQuery(filter: CalendarFilter) {
  return buildQuery({
    productId: filter.productId,
    startDate: filter.startDate,
    endDate: filter.endDate,
    timeZone: viewerTimeZone(),
    includeMyEvents: filter.includeMyEvents,
    includeAssignedTasks: filter.includeAssignedTasks,
    includeDepartmentEvents: filter.includeDepartmentEvents,
    search: filter.search,
    view: filter.view,
    priorities: filter.priorities,
    statuses: filter.statuses,
    eventTypes: filter.eventTypes,
  });
}

async function parseResponse<T>(response: Response): Promise<T> {
  await ensureApiSuccess(response, 'calendar.manage');
  return response.json() as Promise<T>;
}

export async function fetchCalendarEvents(
  filter: CalendarFilter,
  signal?: AbortSignal,
): Promise<CalendarEventSummary[]> {
  const query = scheduleQuery(filter);
  return parseResponse<CalendarEventSummary[]>(await authFetch(`${API_URLS.calendarEvents}${query}`, { signal }));
}

export async function fetchCalendarEventDetail(
  eventId: number,
  productId: number,
  signal?: AbortSignal,
): Promise<CalendarEventDetail> {
  return parseResponse<CalendarEventDetail>(
    await authFetch(`${API_URLS.calendarEvent(eventId)}?productId=${productId}`, { signal }),
  );
}

export async function createCalendarEvent(payload: CalendarEventPayload) {
  return parseResponse<{ id: number; message?: string }>(
    await authFetch(API_URLS.calendarEvents, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(withMoments(payload)),
    }),
  );
}

export async function updateCalendarEvent(eventId: number, payload: Omit<CalendarEventPayload, 'productId'>) {
  return parseResponse<{ id: number; message?: string }>(
    await authFetch(API_URLS.calendarEvent(eventId), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(withMoments(payload)),
    }),
  );
}

export async function deleteCalendarEvent(eventId: number) {
  return parseResponse<{ success?: boolean; message?: string }>(
    await authFetch(API_URLS.calendarEvent(eventId), { method: 'DELETE' }),
  );
}

export async function fetchCalendarInvitations(productId: number, signal?: AbortSignal): Promise<CalendarInvitation[]> {
  return parseResponse<CalendarInvitation[]>(
    await authFetch(`${API_URLS.calendarInvitations}?productId=${productId}`, { signal }),
  );
}

export async function updateInvitationStatus(eventId: number, status: InvitationStatus) {
  return parseResponse<{ success?: boolean; message?: string }>(
    await authFetch(API_URLS.calendarInvitationStatus(eventId), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    }),
  );
}

export async function fetchCalendarAgenda(filter: CalendarFilter, signal?: AbortSignal): Promise<CalendarAgendaItem[]> {
  const query = scheduleQuery(filter);
  return parseResponse<CalendarAgendaItem[]>(await authFetch(`${API_URLS.calendarAgenda}${query}`, { signal }));
}

export async function fetchCalendarTasks(filter: CalendarFilter, signal?: AbortSignal): Promise<CalendarTaskItem[]> {
  const query = buildQuery({
    productId: filter.productId,
    startDate: filter.startDate,
    endDate: filter.endDate,
    timeZone: viewerTimeZone(),
    includeAssignedTasks: filter.includeAssignedTasks,
    search: filter.search,
    priorities: filter.priorities,
    statuses: filter.statuses,
  });
  return parseResponse<CalendarTaskItem[]>(await authFetch(`${API_URLS.calendarTasks}${query}`, { signal }));
}

export async function saveEventNote(eventId: number, noteId: number | null, payload: CalendarNotePayload) {
  const url = noteId == null ? API_URLS.calendarEventNotes(eventId) : API_URLS.calendarEventNote(eventId, noteId);

  return parseResponse<{ id: number; message?: string }>(
    await authFetch(url, {
      method: noteId == null ? 'POST' : 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
  );
}

export async function fetchProductUsersForCalendar(
  productId: number,
  signal?: AbortSignal,
): Promise<ProductUserOption[]> {
  const response = await authFetch(API_URLS.productUsers(productId), { signal });
  const data = await parseResponse<unknown>(response);
  const rawItems: unknown[] = Array.isArray(data)
    ? data
    : Array.isArray(field(data, 'users'))
      ? list(data, 'users')
      : list(data, 'members');

  return rawItems
    .map(item => {
      const resolvedUserId =
        field(item, 'userId', 'UserId', 'userID', 'UserID', 'user_id', 'User_ID') ??
        field(field(item, 'user'), 'id', 'ID', 'userId', 'UserId') ??
        field(item, 'id', 'ID') ??
        0;

      return {
        userId: Number(resolvedUserId),
        name: text(item, ['name', 'userName', 'displayName', 'username']).trim(),
        email: text(item, ['email', 'mail']),
      };
    })
    .filter((item: ProductUserOption) => item.userId > 0 && item.name.length > 0);
}
