import { authFetch } from '../apiClient';
import { getApiErrorMessage } from '../apiErrors';
import { fetchTodos } from '@/features/todos/api/todosApi';
import { fetchCalendarEventDetail } from '@/features/calendar/api/calendarApi';
import { fetchBillingOverview } from '@/features/billing/api/billingApi';
import { fetchDeliveryControl } from '@/features/delivery-control/api/deliveryControlApi';
import { fetchSupportTicketDetail } from '@/features/support-tickets/api/supportTicketApi';
import { updateSprintSchedule } from '@/features/task-backlog/api/sprintPlanningApi';
jest.mock('../apiClient', () => ({ authFetch: jest.fn() }));
const operations: [string, () => Promise<unknown>, string][] = [
  ['todo', () => fetchTodos(), 'manage this todo'],
  ['calendar', () => fetchCalendarEventDetail(1, 10), 'manage this calendar item'],
  ['billing', () => fetchBillingOverview(), 'manage billing'],
  ['delivery', () => fetchDeliveryControl(10, {} as any), 'manage this delivery item'],
  ['support', () => fetchSupportTicketDetail(10, 1, Number, String), 'manage this support ticket'],
  ['sprint', () => updateSprintSchedule(1, '2026-01-01', '2026-01-08', 0), 'manage this sprint'],
];
test.each(operations)(
  '%s keeps 403 and shares the safe contextual error contract',
  async (_module, request, action) => {
    (authFetch as jest.Mock).mockResolvedValue(
      new Response(JSON.stringify({ message: 'SQL connection secret', error: 'private-tenant' }), {
        status: 403,
        headers: { 'content-type': 'application/json' },
      }),
    );
    try {
      await request();
      throw Error('Unexpected success');
    } catch (error) {
      expect(error).toMatchObject({ status: 403 });
      expect(getApiErrorMessage(error, { locale: 'en' })).toContain(action);
      expect(getApiErrorMessage(error, { locale: 'tr' })).toContain('yetkiniz bulunmuyor');
      expect(JSON.stringify(error)).not.toMatch(/secret|private/);
    }
  },
);
