import { ApiError, getApiErrorMessage, readApiBody, type ApiOperation } from '@/lib/api/apiErrors';

// Preserve the existing feature error type/status contract.
export class TaskApiError extends ApiError {
  constructor(
    status: number,
    _legacyFallback: string,
    options: { body?: unknown; operation?: ApiOperation; retryAfter?: string | null } = {},
  ) {
    super(status, { ...options, operation: options.operation ?? 'task.read' });
    this.name = 'TaskApiError';
  }
  get safeMessage() {
    return getApiErrorMessage(this);
  }
}
export async function readTaskApiJson<T>(
  response: Response,
  fallback: string,
  operation: ApiOperation = 'task.read',
): Promise<T> {
  const body = await readApiBody(response);
  if (!response.ok)
    throw new TaskApiError(response.status, fallback, {
      body,
      operation,
      retryAfter: response.headers?.get?.('retry-after'),
    });
  return (body ?? {}) as T;
}
export async function ensureTaskApiSuccess(
  response: Response,
  fallback: string,
  operation: ApiOperation = 'task.update',
): Promise<void> {
  if (!response.ok) {
    const body = await readApiBody(response);
    throw new TaskApiError(response.status, fallback, {
      body,
      operation,
      retryAfter: response.headers?.get?.('retry-after'),
    });
  }
}
export function getTaskApiErrorMessage(
  error: unknown,
  _fallback: string,
  locale?: string,
  operation?: ApiOperation,
): string {
  return getApiErrorMessage(error, { locale, operation });
}
