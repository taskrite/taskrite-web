import type React from 'react';
import clsx from 'clsx';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { BillingOverview } from '../types';
import type { Translate } from '../utils/billingText';

export type Theme = 'light' | 'dark';
export type BillingSectionProps = { overview: BillingOverview; theme: Theme; locale: string; t: Translate };

export function BillingPanel({
  title,
  description,
  theme,
  children,
}: {
  title: string;
  description?: string;
  theme: Theme;
  children: React.ReactNode;
}) {
  const styles = getWorkspaceStyles(theme);
  return (
    <section className={clsx('min-w-0 rounded-xl border p-5 sm:p-6', styles.surface)} aria-label={title}>
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>
      {description && <p className={clsx('mt-1 text-sm', styles.textSecondary)}>{description}</p>}
      {children}
    </section>
  );
}
