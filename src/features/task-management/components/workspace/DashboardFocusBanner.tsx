import { translate } from '@/i18n';

/** Says that the board was opened from a dashboard number and shows every sprint, and offers to leave that view. */
export function DashboardFocusBanner({ locale, onClear }: { locale: string; onClear: () => void }) {
  return (
    <div
      role="status"
      className="my-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-100"
    >
      <span>{translate(locale, 'dashboardEnterprise.allSprints')}</span>
      <button type="button" onClick={onClear}>
        {translate(locale, 'dashboardEnterprise.clearFilter')}
      </button>
    </div>
  );
}
