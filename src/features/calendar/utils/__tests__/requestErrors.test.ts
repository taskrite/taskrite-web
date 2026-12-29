import { buildCalendarCopy } from '../copy';
import { calendarErrorStatus, eventLoadErrorText, isAccessDenied, isLostAccess } from '../requestErrors';

const copy = buildCalendarCopy('en');

it('reads the status of any thrown value', () => {
  expect(calendarErrorStatus(null)).toBeUndefined();
  expect(calendarErrorStatus(new Error('offline'))).toBeUndefined();
  expect(calendarErrorStatus(Object.assign(new Error(), { status: 403 }))).toBe(403);
});

it('separates refused access, missing items and temporary failures', () => {
  expect([401, 403, 404, 500, undefined].map(isAccessDenied)).toEqual([true, true, false, false, false]);
  expect([401, 403, 404, 500, undefined].map(isLostAccess)).toEqual([true, true, true, false, false]);
  expect(eventLoadErrorText({ status: 404 }, copy)).toBe(copy.eventNotFound);
  expect(eventLoadErrorText({ status: 403 }, copy)).toBe(copy.eventAccessDenied);
  expect(eventLoadErrorText({}, copy)).toBe(copy.eventDetailLoadError);
});
