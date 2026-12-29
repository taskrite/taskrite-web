import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { attentionSignals } from '../utils/attentionSignals';
import { isSameItem, statusLabel, workItemKey } from '../utils/workItem';
import { DueCell } from './DueCell';
import { OwnerCell } from './OwnerCell';
import { RowActions } from './RowActions';
import { SignalBadge } from './SignalBadge';
import type { WorklistProps } from './WorkTable';

/** The worklist on phones. */
export function WorkCardList({ items, selectedItem, onInspect, onOpen, followUps, userId }: WorklistProps) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="delivery-mobile-list">
      {items.map(item => (
        <article
          key={`${item.workType}-${item.id}`}
          className="delivery-mobile-item"
          data-selected={isSameItem(item, selectedItem)}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <button type="button" className="delivery-title" onClick={() => onInspect(item)}>
                {item.title}
              </button>
              <div className={`mt-1 text-xs ${workspace.textSecondary}`}>
                {workItemKey(item)} · {statusLabel(item.status, locale)}
              </div>
            </div>
            <RowActions item={item} onOpen={onOpen} onInspect={onInspect} userId={userId} followUps={followUps} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            <OwnerCell item={item} />
            <div className={workspace.textSecondary}>
              <DueCell item={item} />
            </div>
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {attentionSignals(item).map(signal => (
              <SignalBadge key={signal.key} signal={signal} />
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}
