import React from 'react';
import { PriorityBars } from '@/components/ui/PriorityBars';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { DeliveryItem } from '../api/deliveryControlApi';
import { attentionSignals, type AttentionSignal } from '../utils/attentionSignals';
import {
  isSameItem,
  normalize,
  priorityLabel,
  statusLabel,
  statusTone,
  workItemKey,
  workTypeLabelKey,
} from '../utils/workItem';
import { DueCell } from './DueCell';
import { OwnerCell } from './OwnerCell';
import { RowActions, type WorkItemCommands } from './RowActions';
import { SignalBadge } from './SignalBadge';

export type WorklistProps = WorkItemCommands & {
  items: DeliveryItem[];
  selectedItem: DeliveryItem | null;
  followUps: boolean;
  userId?: number;
};

/** Every column but the title has a fixed width in pixels; the title takes the rest. */
const COLUMNS: ReadonlyArray<{ labelKey: string; width?: number }> = [
  { labelKey: 'deliveryWorkspace.workItem' },
  { labelKey: 'deliveryWorkspace.type', width: 80 },
  { labelKey: 'deliveryWorkspace.status', width: 136 },
  { labelKey: 'deliveryWorkspace.owner', width: 132 },
  { labelKey: 'deliveryWorkspace.team', width: 128 },
  { labelKey: 'deliveryWorkspace.priority', width: 100 },
  { labelKey: 'deliveryWorkspace.target', width: 120 },
  { labelKey: 'deliveryWorkspace.signal', width: 150 },
  { labelKey: 'deliveryWorkspace.action', width: 96 },
];

const ROW_DIVIDER = { light: 'divide-y divide-slate-200', dark: 'divide-y divide-slate-800' };
const TASK_BADGE = {
  light: 'border-blue-200 bg-blue-50 text-blue-700',
  dark: 'border-blue-500/20 bg-blue-950/25 text-blue-300',
};

/** The worklist on wide screens: click selects, double click or Ctrl+Enter opens. */
export function WorkTable({
  items,
  selectedItem,
  onSelect,
  onInspect,
  onOpen,
  followUps,
  userId,
}: WorklistProps & { onSelect: (item: DeliveryItem) => void }) {
  const { t, locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);

  return (
    <div className="delivery-table-scroll" role="region" aria-label={t('deliveryWave.worklist')} tabIndex={0}>
      <table className="delivery-work-table">
        <thead className={`border-b ${workspace.tableHeader}`}>
          <tr className="text-[11px] font-semibold uppercase tracking-[0.08em]">
            {COLUMNS.map(({ labelKey, width }) => (
              <th key={labelKey} scope="col" style={width ? { width } : undefined}>
                {t(labelKey)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={ROW_DIVIDER[theme]}>
          {items.map(item => {
            const selected = isSameItem(item, selectedItem);
            return (
              <tr
                key={`${item.workType}-${item.id}`}
                aria-selected={selected}
                data-selected={selected}
                className="delivery-row"
                onClick={() => onSelect(item)}
                onDoubleClick={() => onOpen(item)}
              >
                <th scope="row" className="font-normal">
                  <button
                    type="button"
                    title={item.title}
                    onClick={event => {
                      event.stopPropagation();
                      onSelect(item);
                    }}
                    onKeyDown={event => {
                      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                        event.preventDefault();
                        onOpen(item);
                      }
                    }}
                    className="delivery-title"
                  >
                    {item.title}
                  </button>
                  <div className={`mt-0.5 truncate text-xs ${workspace.textSecondary}`}>{workItemKey(item)}</div>
                </th>
                <td className="px-4 py-2.5">
                  <span
                    className={`inline-flex rounded-md border px-2 py-1 text-[11px] font-semibold ${item.workType === 'Task' ? TASK_BADGE[theme] : workspace.badge}`}
                  >
                    {t(workTypeLabelKey(item))}
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  <span className="tr-status-pill" data-tone={statusTone(item.status)}>
                    {statusLabel(item.status, locale)}
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  <OwnerCell item={item} />
                </td>
                <td className={`truncate px-4 py-2.5 text-xs ${workspace.textSecondary}`}>
                  {item.department || t('deliveryWorkspace.noTeam')}
                </td>
                <td className="px-4 py-2.5 text-xs">
                  <span className="tr-priority" data-priority={normalize(item.priority)}>
                    <PriorityBars priority={normalize(item.priority)} />
                    {priorityLabel(item.priority, locale)}
                  </span>
                </td>
                <td className={`px-4 py-2.5 text-xs font-semibold ${workspace.textPrimary}`}>
                  <DueCell item={item} />
                </td>
                <td>
                  <RowSignals signals={attentionSignals(item)} />
                </td>
                <td>
                  <RowActions item={item} onOpen={onOpen} onInspect={onInspect} userId={userId} followUps={followUps} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** The main signal; the others are counted and named in the tooltip. */
function RowSignals({ signals: [primary, ...others] }: { signals: AttentionSignal[] }) {
  const { t } = useI18n();
  const otherLabels = others.map(signal => t(signal.labelKey));
  return (
    <div className="delivery-row-signals">
      <SignalBadge signal={primary} />
      {others.length > 0 && (
        <span title={otherLabels.join(' · ')} aria-label={otherLabels.join(', ')}>
          +{others.length}
        </span>
      )}
    </div>
  );
}
