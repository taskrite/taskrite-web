import {
  API_OPERATIONS,
  ApiError,
  apiErrorFromResponse,
  getApiErrorMessage,
  logApiFailure,
  resolveApiError,
  validationMessages,
} from '../apiErrors';
import { createTask, deleteTask, updateTask } from '@/features/task-management/api/taskApi';
import { authFetch } from '../apiClient';
jest.mock('../apiClient', () => ({ authFetch: jest.fn() }));
const response = (
  status: number,
  body: unknown = { message: 'SQL connection password=secret; stack trace /tenant/999' },
) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
beforeEach(() => {
  (authFetch as jest.Mock).mockReset();
});

test.each(Object.keys(API_OPERATIONS))(
  '403 uses allowlisted operation context %s and ignores backend prose',
  async op => {
    const error = await apiErrorFromResponse(response(403), op as keyof typeof API_OPERATIONS);
    expect(resolveApiError(error, { locale: 'en' }).message).toContain("don't have permission");
    expect(resolveApiError(error, { locale: 'tr' }).message).toContain('yetkiniz bulunmuyor');
    expect(JSON.stringify(error)).not.toMatch(/secret|tenant|SQL/);
  },
);
test.each([400, 401, 403, 404, 409, 422, 429, 500, 503])(
  '%s hides raw message/title/errors and preserves status',
  async status => {
    const error = await apiErrorFromResponse(
      response(status, { message: 'secret', title: 'secret', error: 'secret', errors: { privateTenant: ['secret'] } }),
    );
    expect(resolveApiError(error).status).toBe(status);
    expect(error.message).not.toMatch(/secret|tenant|SQL/);
    expect(resolveApiError(error, { locale: 'tr' }).message).not.toBe(resolveApiError(error, { locale: 'en' }).message);
  },
);
test('404 does not distinguish hidden foreign resources from missing ones', async () => {
  const foreign = await apiErrorFromResponse(response(404, { message: 'exists in tenant 2' }));
  const missing = await apiErrorFromResponse(response(404, { message: 'does not exist' }));
  expect(foreign.message).toBe(missing.message);
});
test('revision code is recognized only on the matching status; unknown codes and operations never reach messages', () => {
  const known = new ApiError(409, { body: { code: 'task_revision_conflict' } });
  expect(resolveApiError(known).key).toBe('api.error.revisionConflict');
  expect(resolveApiError(new ApiError(409, { body: { code: 'internal-secret' } })).key).toBe('api.error.conflict');
  const forbidden = new ApiError(403, { body: { code: 'task_revision_conflict' }, operation: 'private-token' as any });
  expect(resolveApiError(forbidden).key).toBe('api.error.forbidden');
  expect(forbidden.message).not.toContain('private');
});
test('validation exposes only known fields and safe localized issues', async () => {
  const error = await apiErrorFromResponse(
    response(422, {
      errors: { Title: ['The Title field is required.'], Email: ['SQL secret'], Tenant_Secret: ['private'] },
    }),
  );
  expect(validationMessages(error, 'en')).toEqual({
    title: 'This field is required.',
    email: 'Please check this field.',
  });
  expect(validationMessages(error, 'tr').title).toBe('Bu alan zorunludur.');
  expect(resolveApiError(error).key).toBe('api.error.validation');
});
test.each(['30', '999999', 'invalid', '-2'])('Retry-After %s is bounded and header-only', async header => {
  const r = response(429, { retryAfter: 'secret' });
  r.headers.set('Retry-After', header);
  const error = await apiErrorFromResponse(r);
  expect(error.retryAfterSeconds).toBe(header === '30' ? 30 : undefined);
  expect(error.message).not.toContain('secret');
});
test('network, timeout and cancellation are distinct; unknown exceptions are never displayed', () => {
  expect(resolveApiError(new TypeError('Failed to fetch: secret url')).key).toBe('api.error.network');
  expect(resolveApiError(new TypeError('Cannot read internal property')).key).toBe('api.error.unknown');
  expect(resolveApiError(new DOMException('private', 'TimeoutError')).key).toBe('api.error.timeout');
  expect(resolveApiError(new DOMException('private', 'AbortError'))).toMatchObject({ silent: true, message: '' });
  expect(getApiErrorMessage(new Error('internal SQL secret'))).not.toContain('secret');
});
test.each(['create', 'update', 'delete'])(
  'real task %s API rejects 403 with correct operation; no success result',
  async action => {
    (authFetch as jest.Mock).mockResolvedValue(response(403));
    const promise =
      action === 'create'
        ? createTask({ productId: 10, title: 'Draft', assignee: '' })
        : action === 'update'
          ? updateTask(1, { title: 'Draft' } as any)
          : deleteTask(1);
    try {
      await promise;
      throw Error('Unexpected success');
    } catch (error) {
      expect(error).toMatchObject({ status: 403, operation: `task.${action}` });
      const message = getApiErrorMessage(error, { locale: 'en' });
      expect(message).toContain(
        action === 'update' ? 'edit this task' : action === 'delete' ? 'delete this task' : 'create tasks',
      );
    }
  },
);
test('task update 409 retains classification and never displays technical body', async () => {
  (authFetch as jest.Mock).mockResolvedValue(response(409, { code: 'task_revision_conflict', message: 'SQL secret' }));
  await expect(updateTask(1, {} as any)).rejects.toMatchObject({ status: 409, code: 'task_revision_conflict' });
});

test('uses only trusted fallback copy and records classified diagnostics without exception contents', () => {
  const detail = new Error('fixture diagnostic');
  expect(getApiErrorMessage(detail, { locale: 'en', fallbackMessage: 'The ticket could not be loaded.' })).toBe(
    'The ticket could not be loaded.',
  );
  expect(resolveApiError(new ApiError(503), { locale: 'en' }).key).toBe('api.error.unavailable');
  const log = jest.spyOn(console, 'error').mockImplementation(() => {});
  try {
    logApiFailure('Load ticket', detail);
    expect(log).toHaveBeenCalledWith('Load ticket', { key: 'api.error.unknown', status: 0 });
    logApiFailure('Load ticket', new DOMException('fixture diagnostic', 'AbortError'));
    expect(log).toHaveBeenCalledTimes(1);
  } finally {
    log.mockRestore();
  }
});
