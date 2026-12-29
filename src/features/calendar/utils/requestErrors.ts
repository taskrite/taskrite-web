import type { CalendarCopy } from './copy';

export type CalendarRequestError = { status?: number };

export function calendarErrorStatus(error: unknown): number | undefined {
  return (error as CalendarRequestError | null)?.status;
}

export function isAccessDenied(status?: number) {
  return status === 401 || status === 403;
}

/** The item can no longer be shown: access was refused or it does not exist any more. */
export function isLostAccess(status?: number) {
  return isAccessDenied(status) || status === 404;
}

/** Why the selected event could not be loaded. */
export function eventLoadErrorText(error: CalendarRequestError, copy: CalendarCopy) {
  if (error.status === 404) return copy.eventNotFound;
  return isAccessDenied(error.status) ? copy.eventAccessDenied : copy.eventDetailLoadError;
}
