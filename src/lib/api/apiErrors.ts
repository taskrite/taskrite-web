import { translateFor } from '@/i18n';
export const API_OPERATIONS = {
  general: ['bu işlemi gerçekleştirmek', 'perform this action'],
  'task.read': ['bu görevi görüntülemek', 'view this task'],
  'task.create': ['görev oluşturmak', 'create tasks'],
  'task.update': ['bu görevi düzenlemek', 'edit this task'],
  'task.delete': ['bu görevi silmek', 'delete this task'],
  'sprint.manage': ['sprint üzerinde işlem yapmak', 'manage this sprint'],
  'todo.manage': ['yapılacak iş üzerinde işlem yapmak', 'manage this todo'],
  'calendar.manage': ['takvim üzerinde işlem yapmak', 'manage this calendar item'],
  'support.manage': ['destek talebi üzerinde işlem yapmak', 'manage this support ticket'],
  'message.send': ['mesajlaşma işlemi yapmak', 'perform this messaging action'],
  'billing.manage': ['abonelik üzerinde işlem yapmak', 'manage billing'],
  'product.manage': ['çalışma alanı üzerinde işlem yapmak', 'manage this workspace'],
  'delivery.manage': ['teslimat takibi üzerinde işlem yapmak', 'manage this delivery item'],
  'task.column': ['görev kolonlarını yönetmek', 'manage task columns'],
  'report.manage': ['müşteri raporları üzerinde işlem yapmak', 'manage customer reports'],
  'report.read': ['raporları görüntülemek', 'view reports'],
  'settings.manage': ['ayarları yönetmek', 'manage settings'],
} as const;
export type ApiOperation = keyof typeof API_OPERATIONS;
type FieldIssue = 'required' | 'invalid';
const fields = new Set([
  'title',
  'name',
  'description',
  'email',
  'dueDate',
  'startDate',
  'endDate',
  'priority',
  'assigneeId',
  'productId',
  'productColumnId',
  'sprintIds',
  'storyPoints',
  'hours',
  'text',
]);
const codes = new Set([
  'task_revision_conflict',
  'task_revision_required',
  'task_deleted',
  'sprint_not_planned',
  'sprint_already_active',
  'sprint_state_conflict',
  'quota_exceeded',
  'subscription_feature_missing',
  'branch_outcome_unknown',
  'calendar_date_range_invalid',
  'calendar_reminder_in_past',
  'support_assignee_unavailable',
]);
function operation(value: unknown): ApiOperation {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(API_OPERATIONS, value)
    ? (value as ApiOperation)
    : 'general';
}
function apiErrorLocale(): string {
  try {
    return /(?:^|;\s*)preferredLanguage=tr(?:;|$)/.test(document.cookie) ? 'tr' : 'en';
  } catch {
    return 'en';
  }
}
function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}
function safeCode(body: unknown): string | undefined {
  const data = record(body);
  const value = data.code ?? data.errorCode;
  return typeof value === 'string' && codes.has(value) ? value : undefined;
}
function validation(body: unknown): Readonly<Record<string, FieldIssue>> {
  const result: Record<string, FieldIssue> = {};
  for (const [rawKey, value] of Object.entries(record(record(body).errors)).slice(0, 32)) {
    const key = rawKey.charAt(0).toLowerCase() + rawKey.slice(1);
    if (!fields.has(key)) continue;
    const values = Array.isArray(value) ? value : [value];
    result[key] = values.some(v => v === 'required' || v === `The ${rawKey} field is required.`)
      ? 'required'
      : 'invalid';
  }
  return Object.freeze(result);
}
function retryAfter(value: string | null | undefined): number | undefined {
  if (!value) return;
  const seconds = /^\d{1,6}$/.test(value) ? Number(value) : (Date.parse(value) - Date.now()) / 1000;
  return Number.isFinite(seconds) && seconds >= 0 && seconds <= 3600 ? Math.ceil(seconds) : undefined;
}
export class ApiError extends Error {
  readonly code?: string;
  readonly operation: ApiOperation;
  readonly fieldErrors: Readonly<Record<string, FieldIssue>>;
  readonly retryAfterSeconds?: number;
  constructor(
    public readonly status: number,
    options: { body?: unknown; operation?: ApiOperation; retryAfter?: string | null } = {},
  ) {
    super();
    this.name = 'ApiError';
    this.code = safeCode(options.body);
    this.operation = operation(options.operation);
    this.fieldErrors = validation(options.body);
    this.retryAfterSeconds = status === 429 ? retryAfter(options.retryAfter) : undefined;
    // Existing Error.message consumers receive a safe localized message, never backend text.
    Object.defineProperty(this, 'message', { get: () => resolveApiError(this).message, configurable: true });
  }
}
type PresentationOptions = { locale?: string; operation?: ApiOperation; fallbackMessage?: string };

export function resolveApiError(error: unknown, options: PresentationOptions = {}) {
  const tr = (options.locale ?? apiErrorLocale()).startsWith('tr');
  const data = record(error);
  const name = typeof data.name === 'string' ? data.name : '';
  const status = error instanceof ApiError ? error.status : typeof data.status === 'number' ? data.status : 0;
  const context = operation(options.operation ?? (error instanceof ApiError ? error.operation : undefined));
  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {};
  const code = error instanceof ApiError ? error.code : undefined;
  let message = options.fallbackMessage ?? translateFor(tr, 'ui.apiErrors.actionCouldNotCompleted');
  let retryable = false,
    silent = false,
    key = 'api.error.unknown';
  if (name === 'AbortError') {
    message = '';
    silent = true;
    key = 'api.error.cancelled';
  } else if (name === 'TimeoutError') {
    message = translateFor(tr, 'ui.apiErrors.requestTimedOutPlease');
    retryable = true;
    key = 'api.error.timeout';
  } else if (status === 401) {
    message = translateFor(tr, 'ui.apiErrors.sessionCouldNotVerified');
    key = 'api.error.authentication';
  } else if (status === 403) {
    const action = API_OPERATIONS[context];
    message = tr
      ? `${action[0].charAt(0).toUpperCase() + action[0].slice(1)} için yetkiniz bulunmuyor.`
      : `You don't have permission to ${action[1]}.`;
    key = 'api.error.forbidden';
  } else if (status === 404) {
    message = translateFor(tr, 'ui.apiErrors.resourceWasNotFound');
    key = 'api.error.notFound';
  } else if (status === 409) {
    message =
      code === 'task_revision_conflict'
        ? translateFor(tr, 'ui.apiErrors.taskChangedAnotherOperation')
        : translateFor(tr, 'ui.apiErrors.actionConflictsCurrentState');
    key = code === 'task_revision_conflict' ? 'api.error.revisionConflict' : 'api.error.conflict';
  } else if (status === 428) {
    message = translateFor(tr, 'ui.apiErrors.currentRecordRevisionRequired');
    key = 'api.error.revisionRequired';
  } else if (status === 400 || status === 422) {
    message = Object.keys(fieldErrors).length
      ? translateFor(tr, 'ui.apiErrors.pleaseCheckFormFields')
      : translateFor(tr, 'ui.apiErrors.requestCouldNotValidated');
    key = 'api.error.validation';
  } else if (status === 429) {
    const seconds = error instanceof ApiError ? error.retryAfterSeconds : undefined;
    message = seconds
      ? tr
        ? `Çok fazla istek gönderildi. ${seconds} saniye sonra tekrar deneyin.`
        : `Too many requests. Retry in ${seconds} seconds.`
      : translateFor(tr, 'ui.apiErrors.tooManyRequestsPlease');
    retryable = true;
    key = 'api.error.rateLimit';
  } else if (status === 502 || status === 503 || status === 504) {
    message = translateFor(tr, 'ui.apiErrors.actionTemporarilyUnavailablePlease');
    retryable = true;
    key = 'api.error.unavailable';
  } else if (status >= 500) {
    message = translateFor(tr, 'ui.apiErrors.serverCouldNotComplete');
    retryable = true;
    key = 'api.error.server';
  } else if (
    name === 'TypeError' &&
    typeof data.message === 'string' &&
    /^(Failed to fetch|NetworkError when attempting to fetch resource|Network request failed|Load failed|fetch failed)/i.test(
      data.message,
    )
  ) {
    message = translateFor(tr, 'ui.apiErrors.couldNotConnectServer');
    retryable = true;
    key = 'api.error.network';
  } else if (code === 'branch_outcome_unknown') {
    message = translateFor(tr, 'ui.apiErrors.branchOutcomeCouldNot');
    key = 'api.error.branchUnknown';
  }
  if (status === 409 && !silent) {
    const conflicts: Record<string, readonly [string, string]> = {
      task_deleted: [
        'Bu görev silinmiş. Devam etmeden önce görev listesini yenileyin.',
        'This task has been deleted. Reload the task list before continuing.',
      ],
      sprint_not_planned: [
        'Yalnızca planlanmış bir sprint etkinleştirilebilir.',
        'Only a planned sprint can be activated.',
      ],
      sprint_already_active: [
        'Bu üründe zaten etkin bir sprint var. Önce mevcut sprinti tamamlayın.',
        'This product already has an active sprint. Complete it before activating another.',
      ],
      sprint_state_conflict: [
        'Sprint değişmiş veya mevcut durumunda düzenlenemiyor. Güncel bilgileri yükleyin.',
        'The sprint changed or cannot be edited in its current state. Load the latest information.',
      ],
    };
    if (code && conflicts[code]) {
      message = conflicts[code][tr ? 0 : 1];
      key = `api.error.${code}`;
    }
  }
  if ((status === 400 || status === 422) && !silent) {
    const issues: Record<string, readonly [string, string]> = {
      calendar_date_range_invalid: [
        'Bitiş tarihi başlangıç tarihinden önce olamaz.',
        'The end date cannot be before the start date.',
      ],
      calendar_reminder_in_past: [
        'Hatırlatma zamanı geçmişte kalıyor. Tarihi veya hatırlatma süresini değiştirin.',
        'The reminder would be in the past. Change the event time or reminder interval.',
      ],
      support_assignee_unavailable: [
        'Bu kullanıcı bu talebe atanamaz. Uygun bir sorumlu seçin.',
        'This user cannot be assigned to this ticket. Select an eligible assignee.',
      ],
    };
    if (code && issues[code]) {
      message = issues[code][tr ? 0 : 1];
      key = `api.error.${code}`;
    }
  }
  return { status, code, operation: context, key, message, retryable, silent, fieldErrors };
}
export const getApiErrorMessage = (error: unknown, options: PresentationOptions = {}) =>
  resolveApiError(error, options).message;
export function logApiFailure(operation: string, error: unknown): void {
  const { key, status, silent } = resolveApiError(error);
  if (!silent) console.error(operation, { key, status });
}
export function validationMessages(error: unknown, locale = apiErrorLocale()): Record<string, string> {
  const tr = locale.startsWith('tr');
  return Object.fromEntries(
    Object.entries(resolveApiError(error).fieldErrors).map(([key, issue]) => [
      key,
      issue === 'required'
        ? translateFor(tr, 'ui.apiErrors.fieldRequired')
        : translateFor(tr, 'ui.apiErrors.pleaseCheckField'),
    ]),
  );
}
export async function apiErrorFromResponse(
  response: Response,
  context: ApiOperation = 'general',
  body?: unknown,
): Promise<ApiError> {
  const data = body === undefined ? await readApiBody(response) : body;
  return new ApiError(response.status, {
    body: data,
    operation: context,
    retryAfter: response.headers?.get?.('retry-after'),
  });
}
export async function readApiBody(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}
export async function ensureApiSuccess(response: Response, context: ApiOperation = 'general'): Promise<void> {
  if (!response.ok) throw await apiErrorFromResponse(response, context);
}
