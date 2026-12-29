import clsx from 'clsx';
import Refresh from '@/components/icons/material/Refresh';
import { EnterprisePageFrame } from '@/components/layout/EnterpriseShell';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { getT, type Locale } from '@/i18n';
import type { BillingOverview } from '../types';
import { billingText } from '../utils/billingText';
import { AvailablePlans } from './AvailablePlans';
import { BillingHistory } from './BillingHistory';
import type { Theme } from './BillingPanel';
import { PlanFeatures } from './PlanFeatures';
import { SubscriptionOverview } from './SubscriptionOverview';
import { UsageOverview } from './UsageOverview';

export function BillingPageView({
  theme,
  locale,
  overview,
  isLoading,
  error,
  canManageBilling,
  currentAccountName,
  onRefresh,
}: {
  theme: Theme;
  locale: Locale;
  overview: BillingOverview | null;
  isLoading: boolean;
  error: string | null;
  canManageBilling: boolean;
  currentAccountName?: string | null;
  onRefresh: () => void;
}) {
  const t = getT(locale);
  const styles = getWorkspaceStyles(theme);
  return (
    <EnterprisePageFrame
      theme={theme}
      title={billingText(t, 'title')}
      description={billingText(t, 'description')}
      className="billing-page"
      contentClassName="mx-auto w-full max-w-6xl space-y-5 pb-8"
      headerClassName="mx-auto w-full max-w-6xl"
      meta={
        <span className={clsx('text-xs break-words', styles.textSecondary)}>
          {billingText(t, 'workspace')} · {overview?.accountName || currentAccountName || '—'}
        </span>
      }
      actions={
        canManageBilling ? (
          <WorkspaceButton
            theme={theme}
            variant="ghost"
            disabled={isLoading}
            onClick={onRefresh}
            icon={<Refresh className={isLoading ? 'animate-spin' : ''} fontSize="small" />}
          >
            {billingText(t, isLoading ? 'refreshing' : 'refresh')}
          </WorkspaceButton>
        ) : undefined
      }
    >
      {!canManageBilling && !isLoading ? (
        <p role="alert" className={styles.textSecondary}>
          {billingText(t, 'unauthorized')}
        </p>
      ) : (
        <>
          {error && (
            <div
              role="alert"
              className={clsx(
                'flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4',
                styles.surface,
              )}
            >
              <p className="text-sm">{billingText(t, 'error')}</p>
              <WorkspaceButton theme={theme} disabled={isLoading} onClick={onRefresh}>
                {billingText(t, 'retry')}
              </WorkspaceButton>
            </div>
          )}
          {isLoading && !overview ? (
            <div role="status" aria-label={billingText(t, 'loading')} className="motion-safe:animate-pulse space-y-5">
              {['h-48', 'h-56', 'h-64'].map(height => (
                <div key={height} className={clsx('rounded-xl border', height, styles.surfaceMuted)} />
              ))}
              <span className="sr-only">{billingText(t, 'loading')}</span>
            </div>
          ) : overview && canManageBilling ? (
            <div aria-busy={isLoading} className="space-y-5">
              <SubscriptionOverview overview={overview} theme={theme} locale={locale} t={t} />
              <UsageOverview overview={overview} theme={theme} locale={locale} t={t} />
              <PlanFeatures key={overview.accountId} overview={overview} theme={theme} locale={locale} t={t} />
              <AvailablePlans overview={overview} theme={theme} locale={locale} t={t} />
              <BillingHistory overview={overview} theme={theme} locale={locale} t={t} />
            </div>
          ) : !error && !isLoading ? (
            <p className={styles.textSecondary}>{billingText(t, 'empty')}</p>
          ) : null}
        </>
      )}
    </EnterprisePageFrame>
  );
}
