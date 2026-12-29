import { ApiError, getApiErrorMessage, resolveApiError } from '../apiErrors';
import { authFetch } from '../apiClient';
import { updateCalendarEvent } from '@/features/calendar/api/calendarApi';
import { updateSupportTicket } from '@/features/support-tickets/api/supportTicketApi';
jest.mock('../apiClient', () => ({ authFetch: jest.fn() }));
test.each(['calendar_date_range_invalid', 'calendar_reminder_in_past', 'support_assignee_unavailable'])(
  '%s is accepted from the real feature API and localized without raw data',
  async code => {
    (authFetch as jest.Mock).mockResolvedValue(
      new Response(JSON.stringify({ message: 'SQL secret', error: 'stack secret', code }), { status: 400 }),
    );
    const action = code.startsWith('calendar')
      ? updateCalendarEvent(1, {} as any)
      : updateSupportTicket(1, 2, { status: 'open', assignedTo: 9 });
    try {
      await action;
      throw Error('Expected failure');
    } catch (error) {
      expect(error).toMatchObject({ status: 400, code });
      expect(resolveApiError(error).key).toBe('api.error.' + code);
      expect(getApiErrorMessage(error, { locale: 'tr' })).not.toBe(getApiErrorMessage(error, { locale: 'en' }));
      expect(getApiErrorMessage(error)).not.toMatch(/SQL|secret|stack/);
    }
    expect(resolveApiError(new ApiError(403, { body: { code } })).key).toBe('api.error.forbidden');
    expect(resolveApiError(new ApiError(404, { body: { code } })).key).toBe('api.error.notFound');
  },
);
test('unknown business code and exception prose fall back safely', () => {
  const error = new ApiError(400, { body: { code: 'internal_database_secret', message: 'SQL stack secret' } });
  expect(resolveApiError(error).key).toBe('api.error.validation');
  expect(getApiErrorMessage(error)).not.toMatch(/SQL|stack|secret/);
});
