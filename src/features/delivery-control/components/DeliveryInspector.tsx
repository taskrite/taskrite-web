import React from 'react';
import UserAvatar from '@/components/ui/UserAvatar';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { DeliveryItem } from '../api/deliveryControlApi';
import { INSPECTOR_ID } from '../hooks/useDeliverySelection';
import { attentionSignals, hasSeverity, nextActionKey } from '../utils/attentionSignals';
import { deliveryDate, deliveryDueDate, deliveryPresentation } from '../utils/riskModel';
import {
  assigneeAvatarUrl,
  isUnassigned,
  normalize,
  priorityLabel,
  statusLabel,
  workItemKey,
  workTypeLabelKey,
} from '../utils/workItem';
import DeliveryFollowups from './DeliveryFollowups';
import { DueCell } from './DueCell';
import { SignalBadge } from './SignalBadge';

const EMPTY_PANEL = { light: 'border-slate-200 bg-white', dark: 'border-slate-800 bg-slate-900/55' };
const SECTION_LABEL = 'text-[11px] font-semibold uppercase tracking-[0.12em]';
/** Lower levels are not worth a mention next to the signals. */
const REPORTED_RISK_LEVELS = ['critical', 'high', 'medium'];

type DeliveryInspectorProps = {
  item: DeliveryItem | null;
  onOpen: (item: DeliveryItem, comment?: boolean) => void;
  productId: number;
  userId?: number;
  followUps: boolean;
};

/** Details of the selected work: its health, why it needs attention, who owns it and what to do next. */
export function DeliveryInspector({ item, onOpen, productId, userId, followUps }: DeliveryInspectorProps) {
  const { t, locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);

  if (!item)
    return (
      <aside className={`rounded-md border px-4 py-6 ${EMPTY_PANEL[theme]}`}>
        <p className={`text-sm font-semibold ${workspace.textPrimary}`}>{t('deliveryWorkspace.inspectorEmptyTitle')}</p>
        <p className={`mt-1 text-xs leading-5 ${workspace.textSecondary}`}>
          {t('deliveryWorkspace.inspectorEmptyDescription')}
        </p>
      </aside>
    );

  const badgeClass = `rounded-md border px-2.5 py-1 text-[11px] font-semibold ${workspace.badge}`;
  return (
    <aside id={INSPECTOR_ID} aria-label={t('deliveryWave.insights')} tabIndex={-1} className="delivery-inspector">
      <div className="delivery-inspector-heading">
        <h2>{t('deliveryWave.insights')}</h2>
        <h3>{item.title}</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          <span className={badgeClass}>{workItemKey(item)}</span>
          <span className={badgeClass}>{t(workTypeLabelKey(item))}</span>
          <span className={badgeClass}>{statusLabel(item.status, locale)}</span>
        </div>
      </div>

      <div className="space-y-4 px-4 py-4">
        <HealthSection item={item} />
        <SignalsSection item={item} />
        <OwnerSection item={item} />
        <section className="delivery-inspector-action">
          <div className={`${SECTION_LABEL} ${workspace.textMuted}`}>{t('deliveryWorkspace.nextAction')}</div>
          <p className={`mt-1 text-xs leading-5 ${workspace.textSecondary}`}>{t(nextActionKey(item))}</p>
          <button
            type="button"
            onClick={() => onOpen(item)}
            className={`mt-3 w-full rounded-md px-3 py-2 text-xs font-semibold ${workspace.buttonPrimary}`}
          >
            {t(item.workType === 'Task' ? 'deliveryWorkspace.openTask' : 'deliveryWorkspace.openTicket')}
          </button>
          <button
            type="button"
            onClick={() => onOpen(item, true)}
            className={`mt-2 w-full rounded-md border px-3 py-2 text-xs font-semibold ${workspace.buttonSecondary}`}
          >
            {t('deliveryWorkspace.addComment')}
          </button>
          <DeliveryFollowups
            key={`${item.workType}:${item.id}`}
            productId={productId}
            workType={item.workType}
            workId={item.id}
            userId={userId}
            enabled={followUps}
            allowRequest={!!item.assigneeUserId && item.assigneeUserId !== userId}
            locale={locale}
            theme={theme}
          />
        </section>
      </div>
    </aside>
  );
}

function HealthSection({ item }: { item: DeliveryItem }) {
  const { t, locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const [mainSignal] = attentionSignals(item);
  const riskLevel = normalize(item.riskLevel);
  return (
    <section className="delivery-inspector-health">
      <div className="flex items-start justify-between gap-2">
        <h3 className="delivery-inspector-label">{t('deliveryWave.health')}</h3>
        {REPORTED_RISK_LEVELS.includes(riskLevel) && hasSeverity(mainSignal.key) && (
          <span className="text-xs">{t('deliveryWave.severity', { level: priorityLabel(riskLevel, locale) })}</span>
        )}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-3 text-xs">
        <div>
          <p className={workspace.textSecondary}>{t('deliveryWorkspace.priority')}</p>
          <p className={`mt-1 font-semibold ${workspace.textPrimary}`}>{priorityLabel(item.priority, locale)}</p>
        </div>
        <div>
          <p className={workspace.textSecondary}>{t('deliveryWorkspace.target')}</p>
          <div className={`mt-1 font-semibold ${workspace.textPrimary}`}>
            <DueCell item={item} />
          </div>
          {item.workType === 'Task' && item.dueDate && (
            <p className={`mt-1 text-xs ${workspace.textMuted}`}>{deliveryDueDate(item.dueDate, locale)}</p>
          )}
        </div>
      </div>
      {item.workType === 'Ticket' && <TicketTargets item={item} />}
    </section>
  );
}

/** First response and resolution targets of a ticket, each with what happened to it. */
function TicketTargets({ item }: { item: DeliveryItem }) {
  const { t, locale } = useI18n();
  const { theme } = useTheme();
  const { activeBreach, historicalBreach } = deliveryPresentation(item);
  return (
    <div className={`mt-2 space-y-1 text-xs ${getWorkspaceStyles(theme).textSecondary}`}>
      <p>
        {t('deliveryWorkspace.firstResponseTarget')} · {deliveryDate(item.firstResponseDueAt || undefined, locale)}
        {item.firstResponseAt && (
          <>
            {' '}
            · {t('deliveryWave.respondedAt')} {deliveryDate(item.firstResponseAt, locale)}
          </>
        )}
        {historicalBreach && <> · {t('deliveryWave.signal.slaHistory')}</>}
        {activeBreach && item.firstResponseBreached && !item.firstResponseAt && (
          <> · {t('deliveryWave.signal.slaActive')}</>
        )}
      </p>
      <p>
        {t('deliveryWorkspace.resolutionTarget')} · {deliveryDate(item.resolutionDueAt || undefined, locale)}
        {activeBreach && item.resolutionBreached && <> · {t('deliveryWave.signal.slaActive')}</>}
      </p>
    </div>
  );
}

function SignalsSection({ item }: { item: DeliveryItem }) {
  const { t } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  return (
    <section className="delivery-inspector-signals">
      <div className={`${SECTION_LABEL} ${workspace.textMuted}`}>{t('deliveryWorkspace.why')}</div>
      <div className="mt-2 space-y-2">
        {attentionSignals(item).map(signal => (
          <div key={signal.key} className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <SignalBadge signal={signal} />
              <p className={`mt-0.5 text-xs leading-5 ${workspace.textSecondary}`}>{t(signal.reasonKey)}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function OwnerSection({ item }: { item: DeliveryItem }) {
  const { t, locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const unassigned = isUnassigned(item);
  const owner = unassigned ? t('deliveryWorkspace.noOwner') : item.assignee;
  const labelClass = `text-[11px] font-semibold uppercase tracking-[0.1em] ${workspace.textMuted}`;
  const valueClass = `mt-1 truncate text-xs font-semibold ${workspace.textPrimary}`;
  return (
    <section className="delivery-inspector-owner">
      <div className={`${SECTION_LABEL} ${workspace.textMuted}`}>{t('deliveryWorkspace.ownership')}</div>
      <div className="mt-2 grid grid-cols-2 gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <UserAvatar
            displayName={owner}
            profileImageUrl={unassigned ? null : assigneeAvatarUrl(item)}
            size="sm"
            roundedClassName="rounded-md"
            isDark={theme === 'dark'}
          />
          <div className="min-w-0">
            <p className={labelClass}>{t('deliveryWorkspace.owner')}</p>
            <p className={valueClass}>{owner}</p>
          </div>
        </div>
        <div>
          <p className={labelClass}>{t('deliveryWorkspace.team')}</p>
          <p className={valueClass}>{item.department || t('deliveryWorkspace.noTeam')}</p>
        </div>
      </div>
      <p className={`mt-2 text-xs ${workspace.textSecondary}`}>
        {t('deliveryWorkspace.lastActivity')}:{' '}
        {item.lastActivityAt ? deliveryDate(item.lastActivityAt, locale) : t('deliveryWorkspace.unknownActivity')}
      </p>
      {item.assessment === 'partial' && (
        <p className={`mt-1 text-xs ${workspace.textMuted}`}>{t('deliveryWorkspace.partialAssessment')}</p>
      )}
    </section>
  );
}
