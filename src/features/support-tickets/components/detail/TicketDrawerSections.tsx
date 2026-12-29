import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { taskKey } from '@/features/task-management/utils/taskKey';
import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import type { useTicketDrawer } from '../../hooks/useTicketDrawer';
import type { SupportTicket, SupportTicketStatus } from '../../types';

type WorkspaceStyles = ReturnType<typeof getWorkspaceStyles>;
type SectionProps = { ticket: SupportTicket; workspace: WorkspaceStyles };

/** The drawer is a glance at the ticket; the full page has the complete lists. */
const MAX_LIST_ITEMS = 5;

/** The quick actions cover the common moves; the full page offers every status. */
const QUICK_STATUSES = ['open', 'in-progress', 'resolved', 'closed'] as const;

const PILL = 'rounded-lg border px-2.5 py-1 text-xs font-semibold';
const PANEL = 'rounded-xl border px-4 border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/55';
const NEUTRAL_TONE = 'border-tr-border bg-tr-surface-muted text-tr-text-secondary';

const PRIORITY_TONES = new Map([
  ['critical', 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/25 dark:bg-red-950/35 dark:text-red-300'],
  [
    'high',
    'border-orange-200 bg-orange-50 text-orange-700 dark:border-orange-500/25 dark:bg-orange-950/35 dark:text-orange-300',
  ],
  [
    'medium',
    'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/25 dark:bg-amber-950/35 dark:text-amber-300',
  ],
]);

function statusTone(status: string) {
  const normalized = status.toLowerCase();
  if (normalized.includes('resolved') || normalized.includes('closed')) {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/25 dark:bg-emerald-950/35 dark:text-emerald-300';
  }
  if (normalized.includes('progress')) {
    return 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/25 dark:bg-blue-950/35 dark:text-blue-300';
  }
  return NEUTRAL_TONE;
}

function formatDate(value: string | undefined, locale: string) {
  if (!value) return '-';
  const date = parseBusinessTimestamp(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function useTicketLabels() {
  const { t } = useI18n();
  const statusLabels = {
    open: t('supportTickets.drawer.status.open'),
    'in-progress': t('supportTickets.drawer.status.inProgress'),
    resolved: t('supportTickets.drawer.status.resolved'),
    closed: t('supportTickets.drawer.status.closed'),
  } satisfies Partial<Record<SupportTicketStatus, string>>;
  const priorityLabels: Record<SupportTicket['priority'], string> = {
    low: t('supportTickets.drawer.priority.low'),
    medium: t('supportTickets.drawer.priority.medium'),
    high: t('supportTickets.drawer.priority.high'),
    critical: t('supportTickets.drawer.priority.critical'),
  };
  return { statusLabels, priorityLabels };
}

function SectionLabel({ workspace, children }: { workspace: WorkspaceStyles; children: React.ReactNode }) {
  return <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${workspace.textMuted}`}>{children}</p>;
}

function SectionHeader({ workspace, label, count }: { workspace: WorkspaceStyles; label: string; count: number }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <SectionLabel workspace={workspace}>{label}</SectionLabel>
      <span className={`${PILL} ${workspace.badge}`}>{count}</span>
    </div>
  );
}

export function TicketStatusBadges({ ticket }: { ticket: SupportTicket }) {
  const { statusLabels, priorityLabels } = useTicketLabels();
  return (
    <>
      <span className={`${PILL} ${statusTone(ticket.status)}`}>
        {(statusLabels as Partial<Record<SupportTicketStatus, string>>)[ticket.status] ||
          ticket.status ||
          statusLabels.open}
      </span>
      <span className={`${PILL} ${PRIORITY_TONES.get(ticket.priority.toLowerCase()) ?? NEUTRAL_TONE}`}>
        {priorityLabels[ticket.priority] || ticket.priority || priorityLabels.medium}
      </span>
    </>
  );
}

type OverviewProps = SectionProps & {
  departmentName: (storedNameOrId?: string | null, id?: number | null) => string;
};

/** Status, description, people and the department route of the ticket. */
export function TicketDrawerOverview({ ticket, workspace, departmentName }: OverviewProps) {
  const { t, dateLocale } = useI18n();
  const facts = [
    [t('supportTickets.drawer.createdBy'), ticket.createdBy.name || t('supportTickets.drawer.unknown')],
    [t('supportTickets.drawer.assignedTo'), ticket.assignedTo?.name || t('supportTickets.drawer.unassigned')],
    [t('supportTickets.drawer.updated'), formatDate(ticket.updatedAt || ticket.createdAt, dateLocale)],
  ];
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <TicketStatusBadges ticket={ticket} />
        <span className={`${PILL} ${workspace.badge}`}>#{ticket.id}</span>
        {ticket.sla?.status ? <span className={`${PILL} ${workspace.badge}`}>SLA: {ticket.sla.status}</span> : null}
      </div>

      <section className="rounded-xl border px-4 py-4 border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/55">
        <SectionLabel workspace={workspace}>{t('supportTickets.drawer.summary')}</SectionLabel>
        <p className={`mt-3 whitespace-pre-wrap text-sm leading-6 ${workspace.textPrimary}`}>
          {ticket.description?.trim() || t('supportTickets.noDescription')}
        </p>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        {facts.map(([label, value]) => (
          <div key={label} className={`${PANEL} py-3`}>
            <SectionLabel workspace={workspace}>{label}</SectionLabel>
            <p className="mt-1 truncate text-sm font-semibold">{value}</p>
          </div>
        ))}
      </div>

      <section className={`${PANEL} py-4`}>
        <SectionLabel workspace={workspace}>{t('supportTickets.drawer.operationFlow')}</SectionLabel>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-semibold">
          <span>{departmentName(ticket.fromDepartment, ticket.fromDepartmentId)}</span>
          <span className={workspace.textMuted}>{'→'}</span>
          <span>{departmentName(ticket.toDepartment, ticket.toDepartmentId)}</span>
        </div>
      </section>
    </>
  );
}

type QuickActionsProps = SectionProps & {
  drawer: Pick<
    ReturnType<typeof useTicketDrawer>,
    | 'responseText'
    | 'setResponseText'
    | 'submittingResponse'
    | 'submitResponse'
    | 'updatingStatus'
    | 'updateStatus'
    | 'actionMessage'
  >;
  focusReply: boolean;
};

export function TicketDrawerQuickActions({ ticket, workspace, drawer, focusReply }: QuickActionsProps) {
  const { t } = useI18n();
  const { statusLabels } = useTicketLabels();
  const { responseText, submittingResponse, updatingStatus } = drawer;
  const replyLength = responseText.trim().length;
  const canSubmit = replyLength > 0 && !submittingResponse;

  return (
    <section className={`${PANEL} py-4`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <SectionLabel workspace={workspace}>{t('supportTickets.drawer.quickAction')}</SectionLabel>
          <p className={`mt-1 text-xs ${workspace.textSecondary}`}>{t('supportTickets.drawer.quickActionHint')}</p>
        </div>
        {drawer.actionMessage ? <span className={`${PILL} ${workspace.badge}`}>{drawer.actionMessage}</span> : null}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {QUICK_STATUSES.map(status => (
          <button
            key={status}
            type="button"
            onClick={() => void drawer.updateStatus(status)}
            disabled={updatingStatus !== null || ticket.status === status}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${ticket.status === status ? statusTone(status) : workspace.buttonSecondary} ${updatingStatus !== null ? 'opacity-60' : ''}`}
          >
            {updatingStatus === status ? t('supportTickets.drawer.updating') : statusLabels[status]}
          </button>
        ))}
      </div>
      <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/55">
        <textarea
          autoFocus={focusReply}
          value={responseText}
          onChange={event => drawer.setResponseText(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
              event.preventDefault();
              void drawer.submitResponse();
            }
          }}
          rows={3}
          className="min-h-[86px] w-full resize-none border-0 bg-transparent px-3 py-3 text-sm leading-6 outline-none text-slate-900 placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-600"
          placeholder={t('supportTickets.drawer.responsePlaceholder')}
        />
        <div className={`flex items-center justify-between gap-3 border-t px-3 py-2 ${workspace.border}`}>
          <span className={`text-[11px] ${workspace.textMuted}`}>
            {t('supportTickets.drawer.characterCount', { count: replyLength })}
          </span>
          <button
            type="button"
            onClick={() => void drawer.submitResponse()}
            disabled={!canSubmit}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${canSubmit ? 'bg-blue-600 text-white hover:bg-blue-500' : 'bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-600'}`}
          >
            {submittingResponse
              ? t('supportTickets.drawer.submittingResponse')
              : t('supportTickets.drawer.submitResponse')}
          </button>
        </div>
      </div>
    </section>
  );
}

type LinkedTasksProps = SectionProps & { onOpenTask: (taskId: number) => void };

export function TicketDrawerLinkedTasks({ ticket, workspace, onOpenTask }: LinkedTasksProps) {
  const { t } = useI18n();
  if (!ticket.linkedTasks?.length) return null;
  return (
    <section className={`${PANEL} py-4`}>
      <SectionHeader
        workspace={workspace}
        label={t('supportTickets.drawer.linkedTasks')}
        count={ticket.linkedTasks.length}
      />
      <div className="mt-3 space-y-2">
        {ticket.linkedTasks.slice(0, MAX_LIST_ITEMS).map(task => (
          <button
            key={task.id}
            type="button"
            onClick={() => onOpenTask(task.id)}
            className="w-full rounded-lg border px-3 py-2 text-left transition border-slate-200 bg-slate-50 hover:bg-white dark:border-slate-800 dark:bg-slate-950/65 dark:hover:bg-slate-900"
          >
            <p className="truncate text-sm font-semibold">{task.title}</p>
            <p className={`mt-1 text-xs ${workspace.textSecondary}`}>
              {taskKey(task.id)}
              {task.assignee ? ` · ${task.assignee}` : ''}
            </p>
          </button>
        ))}
      </div>
    </section>
  );
}

export function TicketDrawerResponses({ ticket, workspace }: SectionProps) {
  const { t, dateLocale } = useI18n();
  return (
    <section className={`${PANEL} py-4`}>
      <SectionHeader
        workspace={workspace}
        label={t('supportTickets.drawer.responses')}
        count={ticket.responses.length}
      />
      <div className="mt-3 space-y-2">
        {ticket.responses.length ? (
          ticket.responses.slice(-MAX_LIST_ITEMS).map(response => (
            <div
              key={response.id}
              className="rounded-lg border px-3 py-2 border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/65"
            >
              <div className="flex items-center justify-between gap-3">
                <p className="truncate text-xs font-semibold">{response.author.name}</p>
                <span className={`text-[11px] ${workspace.textMuted}`}>
                  {formatDate(response.createdAt, dateLocale)}
                </span>
              </div>
              <p className={`mt-1 text-sm leading-5 ${workspace.textSecondary}`}>{response.content}</p>
            </div>
          ))
        ) : (
          <p className={`text-sm ${workspace.textSecondary}`}>{t('supportTickets.drawer.noResponses')}</p>
        )}
      </div>
    </section>
  );
}
