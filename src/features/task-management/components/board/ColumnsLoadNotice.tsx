import EnterpriseState from '@/components/feedback/EnterpriseState';
import type { ColumnLoadState } from '../../hooks/useProductColumns';

const FAILURE_HINTS: Partial<Record<ColumnLoadState, string>> = {
  forbidden: 'reliability.forbidden',
  unauthorized: 'reliability.session',
};

/** Shown in place of the columns while they load, or with a retry button when they could not be loaded. */
export function ColumnsLoadNotice({
  state,
  t,
  onRetry,
}: {
  state: ColumnLoadState;
  t: (key: string) => string;
  onRetry: () => void;
}) {
  const loading = state === 'loading' || state === 'retrying';
  return (
    <EnterpriseState
      variant={loading ? 'loading' : 'error'}
      title={t(loading ? 'taskManagement.columnsLoading' : 'taskManagement.columnLoadError')}
      description={t(FAILURE_HINTS[state] ?? 'reliability.preserved')}
      actions={
        loading ? undefined : (
          <button type="button" className="rounded-md bg-blue-600 px-4 py-2 text-white" onClick={onRetry}>
            {t('notificationBell.retry')}
          </button>
        )
      }
    />
  );
}
