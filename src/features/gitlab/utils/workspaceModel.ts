import { translate, type Locale } from '@/i18n';
import { ApiError, getApiErrorMessage } from '@/lib/api/apiErrors';

/** Missing approval/conflict data must never be interpreted as permission to merge. */
export function isMergeReady(item: {
  state: string;
  draft?: boolean;
  hasConflicts?: boolean | null;
  approvalsLeft?: number | null;
  blockingDiscussionsResolved?: boolean | null;
  detailedMergeStatus?: string | null;
  mergeStatus?: string | null;
  pipelineStatus?: string | null;
}) {
  const status = item.detailedMergeStatus || item.mergeStatus;
  return (
    item.state === 'opened' &&
    item.draft === false &&
    item.hasConflicts === false &&
    item.approvalsLeft === 0 &&
    item.blockingDiscussionsResolved !== false &&
    (status === 'mergeable' || status === 'can_be_merged') &&
    (!item.pipelineStatus || ['success', 'skipped'].includes(item.pipelineStatus))
  );
}

/** The user lost access: data that is already on screen must be removed, not shown as stale. */
export function isAccessDenied(error: unknown) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

export function failureKey(status: number) {
  if (status === 401) return 'authentication';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'notFound';
  if (status === 429) return 'rateLimited';
  return 'unavailable';
}

export function gitLabErrorMessage(error: unknown, locale: Locale, fallbackMessage: string) {
  const status = typeof error === 'object' && error !== null && 'status' in error ? error.status : undefined;
  if (typeof status === 'number') {
    const key = failureKey(status);
    if (key !== 'unavailable' || status >= 500) return translate(locale, `gitlabWorkspace.${key}`);
  }
  return getApiErrorMessage(error, { locale, fallbackMessage });
}

export function safeLog(text: string, limit = 200000) {
  // Keep tabs/newlines; remove ANSI escape sequences and other control characters.
  return (
    text
      .slice(0, limit)
      // eslint-disable-next-line no-control-regex -- strips/detects control characters in untrusted text on purpose
      .replace(/\x1b\[[0-?]*[ -/]*[@-~]/g, '')
      // eslint-disable-next-line no-control-regex -- strips/detects control characters in untrusted text on purpose
      .replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '')
  );
}
