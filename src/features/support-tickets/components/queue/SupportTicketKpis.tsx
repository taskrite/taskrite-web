import React from 'react';
import InboxOutlinedIcon from '@/components/icons/material/InboxOutlined';
import HourglassEmptyOutlinedIcon from '@/components/icons/material/HourglassEmptyOutlined';
import WarningAmberOutlinedIcon from '@/components/icons/material/WarningAmberOutlined';
import TaskAltOutlinedIcon from '@/components/icons/material/TaskAltOutlined';
import { translate } from '@/i18n';
import type { SupportQueueSummary, TicketScope } from '../../types';

export default function SupportTicketKpis({
  summary,
  loading,
  error,
  locale,
  activeScope,
  onScopeChange,
}: {
  summary: SupportQueueSummary | null;
  loading: boolean;
  error: boolean;
  locale: string;
  activeScope: TicketScope;
  onScopeChange: (scope: TicketScope) => void;
}) {
  const cards = [
    { key: 'open' as const, scope: 'open-tickets' as const, Icon: InboxOutlinedIcon },
    { key: 'awaitingResponse' as const, scope: 'awaiting-my-response' as const, Icon: HourglassEmptyOutlinedIcon },
    { key: 'slaAtRisk' as const, scope: 'sla-at-risk' as const, Icon: WarningAmberOutlinedIcon },
    { key: 'resolvedToday' as const, scope: 'resolved-today' as const, Icon: TaskAltOutlinedIcon },
  ];
  return (
    <section aria-label={translate(locale, 'supportOperations.kpis')} aria-busy={loading}>
      <div className="support-kpis">
        {cards.map(({ key, scope, Icon }) => (
          <button
            key={key}
            type="button"
            className="support-kpi"
            data-attention={(key === 'slaAtRisk' && Boolean(summary?.slaAtRisk)) || undefined}
            aria-pressed={activeScope === scope}
            disabled={loading || error || !summary}
            onClick={() => onScopeChange(scope)}
          >
            <span className="support-kpi-label">
              <Icon aria-hidden="true" fontSize="small" />
              {translate(locale, `supportOperations.${key}`)}
            </span>
            {loading ? (
              <span className="support-kpi-skeleton" aria-hidden="true" />
            ) : (
              <strong>{!error && summary ? summary[key].toLocaleString(locale) : '—'}</strong>
            )}
          </button>
        ))}
      </div>
      <p className="support-kpi-caption" role={error ? 'status' : undefined}>
        {!loading && (error || !summary)
          ? translate(locale, 'supportOperations.summaryUnavailable')
          : translate(locale, 'supportOperations.summaryScope')}
      </p>
      {!loading && !error && !!summary?.unverifiableSla && (
        <p className="support-kpi-caption">
          {translate(locale, 'supportOperations.summaryUnverifiable', { count: summary.unverifiableSla })}
        </p>
      )}
    </section>
  );
}
