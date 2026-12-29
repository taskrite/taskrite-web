import React from 'react';
import HistoryOutlinedIcon from '@/components/icons/material/HistoryOutlined';
import WarningAmberOutlinedIcon from '@/components/icons/material/WarningAmberOutlined';
import TaskAltOutlinedIcon from '@/components/icons/material/TaskAltOutlined';
import HelpOutlineIcon from '@/components/icons/material/HelpOutline';
import { translate } from '@/i18n';
import { formatBusinessDateTime, parseBusinessTimestamp } from '@/lib/format/businessTime';
import type { SupportTicket } from '../../types';
import { isTerminalTicket, isUnverifiableSla, getSlaLabel, formatSlaMinutes } from '../../utils/ticketDisplay';

export default function SupportTicketSlaPanel({ ticket, locale }: { ticket: SupportTicket; locale: string }) {
  const sla = ticket.sla;
  if (!sla) return <p className="support-sla-caption">{translate(locale, 'supportOperations.noSla')}</p>;
  const terminal = isTerminalTicket(ticket.status);
  const unknown = isUnverifiableSla(sla);
  const historical = terminal && (sla.firstResponseBreached || sla.resolutionBreached || sla.status === 'breached');
  const activeRisk = !terminal && (sla.isActiveRisk ?? ['at-risk', 'breached'].includes(sla.status));
  const activeBreach = activeRisk && sla.status === 'breached';
  const Icon = unknown
    ? HelpOutlineIcon
    : historical
      ? HistoryOutlinedIcon
      : activeRisk
        ? WarningAmberOutlinedIcon
        : TaskAltOutlinedIcon;
  // Use backend durations. For older API responses, derive from actual deadlines/events, never clamped remainingMinutes.
  const duration = (deadline: string, actual: string | null | undefined, overdue: boolean) => {
    if (!actual) return null;
    const delta = (parseBusinessTimestamp(actual).getTime() - parseBusinessTimestamp(deadline).getTime()) / 60000;
    return Number.isFinite(delta) ? Math.max(0, Math.ceil(overdue ? delta : -delta)) : null;
  };
  const evaluatedAt = sla.evaluatedAt;
  const stages = [
    {
      key: 'firstResponse',
      target: sla.firstResponseTargetMinutes,
      due: sla.firstResponseDueAt,
      done: sla.hasFirstResponse || terminal,
      breached: sla.firstResponseBreached,
      unknown: sla.firstResponseOutcome === 'unknown' || (unknown && !sla.hasFirstResponse),
      remaining:
        sla.firstResponseRemainingMinutes ??
        (!terminal && !sla.hasFirstResponse ? duration(sla.firstResponseDueAt, evaluatedAt, false) : null),
      overdue:
        sla.firstResponseOverdueMinutes ??
        duration(
          sla.firstResponseDueAt,
          sla.hasFirstResponse ? sla.firstResponseAt : terminal ? ticket.completedAt : evaluatedAt,
          true,
        ),
    },
    {
      key: 'resolution',
      target: sla.resolutionTargetMinutes,
      due: sla.resolutionDueAt,
      done: terminal,
      breached: sla.resolutionBreached,
      unknown,
      remaining:
        sla.resolutionRemainingMinutes ?? (!terminal ? duration(sla.resolutionDueAt, evaluatedAt, false) : null),
      overdue:
        sla.resolutionOverdueMinutes ??
        duration(sla.resolutionDueAt, terminal ? ticket.completedAt : evaluatedAt, true),
    },
  ];
  const text = (key: string) => translate(locale, `supportOperations.${key}`);
  return (
    <div
      className="support-ticket-sla-panel support-sla"
      data-tone={
        unknown ? 'unknown' : historical ? 'history' : activeBreach ? 'danger' : activeRisk ? 'warning' : 'normal'
      }
    >
      <p className="support-sla-heading">
        <Icon aria-hidden="true" fontSize="small" />
        {unknown ? text('unknown') : historical ? text('historicalBreach') : getSlaLabel(sla, locale)}
      </p>
      {unknown ? <p className="support-sla-caption">{text('unverifiableCompletion')}</p> : null}
      {stages.map(stage => (
        <div
          key={stage.key}
          className="support-sla-stage"
          data-stage={
            stage.unknown ? 'unknown' : stage.breached && !stage.done ? 'danger' : stage.breached ? 'history' : 'normal'
          }
        >
          <strong>{text(stage.key)}</strong>
          <span>
            {stage.unknown
              ? text('unverifiable')
              : stage.breached
                ? `${terminal || (stage.key === 'firstResponse' && sla.hasFirstResponse) ? text('historicalBreach') : text('overdue')}${stage.overdue != null ? ` · ${formatSlaMinutes(stage.overdue, locale)}` : ` · ${text('durationUnavailable')}`}`
                : stage.done
                  ? stage.key === 'firstResponse' && !sla.hasFirstResponse
                    ? text('closedWithoutResponse')
                    : text('met')
                  : stage.remaining != null
                    ? `${formatSlaMinutes(stage.remaining, locale)} · ${text('remaining')}`
                    : text('durationUnavailable')}
          </span>
          {(() => {
            // Shown only for a running stage with a server target and remaining time; nothing is estimated.
            if (
              stage.done ||
              stage.unknown ||
              stage.breached ||
              stage.remaining == null ||
              !stage.target ||
              stage.target <= 0
            )
              return null;
            const used = Math.min(100, Math.max(0, Math.round(100 * (1 - stage.remaining / stage.target))));
            const label = translate(locale, 'supportPeople.slaUsed', { value: used });
            return (
              <div
                className="support-sla-bar"
                role="progressbar"
                aria-label={`${text(stage.key)}: ${label}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={used}
                data-tone={used >= 90 ? 'danger' : used >= 70 ? 'warning' : undefined}
                title={label}
              >
                <i style={{ width: `${used}%` }} />
              </div>
            );
          })()}
          <time dateTime={stage.due}>
            {text('deadline')}: {formatBusinessDateTime(stage.due, locale)}
          </time>
        </div>
      ))}
      {evaluatedAt ? (
        <p className="support-sla-caption">
          {text('evaluatedAt')}: {formatBusinessDateTime(evaluatedAt, locale)}
        </p>
      ) : null}
    </div>
  );
}
