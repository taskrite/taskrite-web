import { ApiError, getApiErrorMessage, resolveApiError } from '../apiErrors';
import { activateSprint } from '@/features/task-management/api/taskApi';
import { authFetch } from '../apiClient';
import { fetchCheckoutCart } from '@/features/checkout/api/checkoutApi';
jest.mock('../apiClient', () => ({ authFetch: jest.fn() }));
test.each(['sprint_not_planned', 'sprint_already_active', 'sprint_state_conflict', 'task_deleted'])(
  '%s is localized only at its documented status',
  async code => {
    const error = new ApiError(409, { body: { code, message: 'SQL secret' }, operation: 'sprint.manage' });
    expect(resolveApiError(error).key).toBe(`api.error.${code}`);
    const en = getApiErrorMessage(error, { locale: 'en' }),
      tr = getApiErrorMessage(error, { locale: 'tr' });
    expect(en).not.toBe(tr);
    expect(en).not.toMatch(/SQL|secret/);
    expect(resolveApiError(new ApiError(403, { body: { code } })).key).toBe('api.error.forbidden');
    expect(resolveApiError(new ApiError(404, { body: { code } })).key).toBe('api.error.notFound');
  },
);
test.each(['sprint_not_planned', 'sprint_already_active', 'sprint_state_conflict'])(
  'actual activateSprint consumes backend %s',
  async code => {
    (authFetch as jest.Mock).mockResolvedValue(
      new Response(JSON.stringify({ message: 'legacy text', code }), { status: 409 }),
    );
    try {
      await activateSprint(1);
      throw new Error('Expected rejection');
    } catch (error) {
      expect(error).toMatchObject({ status: 409, code, operation: 'sprint.manage' });
      expect(resolveApiError(error).key).toBe(`api.error.${code}`);
    }
  },
);
test('checkout status is preserved rather than wrapped in a raw Error', async () => {
  (authFetch as jest.Mock).mockResolvedValue(new Response('{"message":"SQL secret"}', { status: 403 }));
  await expect(fetchCheckoutCart()).rejects.toMatchObject({ status: 403, operation: 'billing.manage' });
});
test('Retry-After HTTP date works, and 428 has a revision classification', async () => {
  expect(resolveApiError(new ApiError(428, { body: { code: 'task_revision_required' } })).key).toBe(
    'api.error.revisionRequired',
  );
  const clock = jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-14T00:00:00Z'));
  try {
    expect(new ApiError(429, { retryAfter: 'Sat, 14 Nov 2026 00:00:30 GMT' }).retryAfterSeconds).toBe(30);
  } finally {
    clock.mockRestore();
  }
});
