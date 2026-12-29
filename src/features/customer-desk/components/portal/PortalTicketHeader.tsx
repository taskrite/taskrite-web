import React from 'react';
import clsx from 'clsx';
import ArrowBackRoundedIcon from '@/components/icons/material/ArrowBackRounded';
import CheckRoundedIcon from '@/components/icons/material/CheckRounded';
import { EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { CustomerPortalTicket, Theme } from '../../types';
import { formatDateTime, isDone, portalText, priorityTone, statusTone } from '../../utils/deskModel';

function ProgressSteps({ theme, locale, status }: { theme: Theme; locale: string; status: string }) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string) => portalText(locale, key);
  const done = isDone(status);
  const steps = [
    { key: 'step_received', complete: true, current: status === 'open' },
    {
      key: 'step_inProgress',
      complete: status !== 'open',
      current: status === 'waiting-on-operations' || status === 'waiting-on-customer',
    },
    { key: 'step_resolved', complete: done, current: done },
  ];
  return (
    <ol className="flex items-center gap-2" aria-label={t('step_inProgress')}>
      {steps.map((step, index) => (
        <React.Fragment key={step.key}>
          {index > 0 ? (
            <li
              aria-hidden="true"
              className={clsx(
                'h-0.5 flex-1 rounded-full',
                step.complete ? 'bg-blue-600' : theme === 'dark' ? 'bg-slate-800' : 'bg-slate-200',
              )}
            />
          ) : null}
          <li className="flex items-center gap-2" aria-current={step.current ? 'step' : undefined}>
            <span
              className={clsx(
                'inline-flex h-6 w-6 items-center justify-center rounded-full border text-[11px] font-bold',
                step.complete ? 'border-blue-600 bg-blue-600 text-white' : clsx(workspace.border, workspace.textMuted),
                step.current && !done && 'ring-4 ring-blue-500/15',
              )}
            >
              {step.complete ? <CheckRoundedIcon sx={{ fontSize: 14 }} /> : index + 1}
            </span>
            <span
              className={clsx(
                'whitespace-nowrap text-xs font-semibold',
                step.complete || step.current ? workspace.textPrimary : workspace.textMuted,
              )}
            >
              {t(step.key)}
            </span>
          </li>
        </React.Fragment>
      ))}
    </ol>
  );
}

const BANNER_TONES = {
  waiting: {
    light: 'border-blue-200 bg-blue-50 text-blue-800',
    dark: 'border-blue-500/25 bg-blue-500/10 text-blue-200',
  },
  resolved: {
    light: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dark: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200',
  },
};

/** Says what happens next when the request waits for the customer or is done. */
function StatusBanner({ theme, locale, status }: { theme: Theme; locale: string; status: string }) {
  const waiting = status === 'waiting-on-customer';
  if (!waiting && !isDone(status)) return null;
  return (
    <p
      className={clsx(
        'mt-4 rounded-lg border px-3 py-2 text-[13px]',
        BANNER_TONES[waiting ? 'waiting' : 'resolved'][theme],
      )}
    >
      {portalText(locale, waiting ? 'waitingBanner' : 'resolvedBanner')}
    </p>
  );
}

export function PortalTicketHeader({
  theme,
  locale,
  ticket,
  onBack,
}: {
  theme: Theme;
  locale: string;
  ticket: CustomerPortalTicket;
  onBack: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => portalText(locale, key, params);
  return (
    <div className={clsx('border-b px-5 py-4 sm:px-6', workspace.border)}>
      <button
        type="button"
        onClick={onBack}
        className={clsx('mb-3 inline-flex items-center gap-1 text-xs font-semibold lg:hidden', workspace.textSecondary)}
      >
        <ArrowBackRoundedIcon sx={{ fontSize: 16 }} />
        {t('back')}
      </button>
      <div className={clsx('flex flex-wrap items-center gap-x-2 gap-y-1 text-xs', workspace.textMuted)}>
        {ticket.reference ? (
          <>
            <span className="font-mono font-semibold">{t('requestNo', { id: ticket.reference })}</span>
            <span>·</span>
          </>
        ) : null}
        <span>{t('openedAt', { date: formatDateTime(locale, ticket.createdAt) })}</span>
      </div>
      <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <h2 className={clsx('break-words text-lg font-semibold leading-snug sm:text-xl', workspace.textPrimary)}>
          {ticket.subject}
        </h2>
        <div className="flex shrink-0 gap-1.5">
          <EnterpriseStatusBadge theme={theme} tone={statusTone(ticket.status)} dot>
            {t(`status_${ticket.status}`)}
          </EnterpriseStatusBadge>
          <EnterpriseStatusBadge theme={theme} tone={priorityTone(ticket.priority)}>
            {t(`priority_${ticket.priority}`)}
          </EnterpriseStatusBadge>
        </div>
      </div>
      <div className="mt-4">
        <ProgressSteps theme={theme} locale={locale} status={ticket.status} />
      </div>
      <StatusBanner theme={theme} locale={locale} status={ticket.status} />
    </div>
  );
}
