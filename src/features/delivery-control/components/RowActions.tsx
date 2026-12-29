import React from 'react';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { DeliveryItem } from '../api/deliveryControlApi';

export type WorkItemCommands = {
  onOpen: (item: DeliveryItem, comment?: boolean) => void;
  /** Selects the item and moves to its details, where updates are requested. */
  onInspect: (item: DeliveryItem) => void;
};

/** Why the owner cannot be asked for an update, or null when they can. */
function requestBlockedKey(item: DeliveryItem, userId: number | undefined): string | null {
  if (!item.assigneeUserId) return 'deliveryWorkspace.recipientUnavailable';
  return item.assigneeUserId === userId ? 'deliveryWave.selfRequest' : null;
}

export function RowActions({
  item,
  onOpen,
  onInspect,
  followUps,
  userId,
}: WorkItemCommands & {
  item: DeliveryItem;
  /** Without follow-up support the request action is not offered at all. */
  followUps: boolean;
  userId?: number;
}) {
  const { t } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const blockedKey = requestBlockedKey(item, userId);
  return (
    <div
      role="presentation"
      onClick={event => event.stopPropagation()}
      onDoubleClick={event => event.stopPropagation()}
    >
      <Menu>
        <MenuButton
          className={`delivery-action-trigger ${workspace.buttonSecondary}`}
          aria-label={t('deliveryWave.itemActions', { title: item.title })}
        >
          ⋯
        </MenuButton>
        <MenuItems anchor="bottom end" className={`delivery-action-menu ${workspace.surfaceRaised}`}>
          <MenuItem>
            <button type="button" onClick={() => onOpen(item)}>
              {t(item.workType === 'Task' ? 'deliveryWorkspace.openTask' : 'deliveryWorkspace.openTicket')}
            </button>
          </MenuItem>
          <MenuItem>
            <button type="button" onClick={() => onOpen(item, true)}>
              {t('deliveryWorkspace.addComment')}
            </button>
          </MenuItem>
          {followUps && (
            <MenuItem disabled={Boolean(blockedKey)}>
              <button type="button" disabled={Boolean(blockedKey)} onClick={() => onInspect(item)}>
                {t('deliveryWorkspace.requestUpdate')}
              </button>
            </MenuItem>
          )}
          {followUps && blockedKey && <p className="delivery-disabled-reason">{t(blockedKey)}</p>}
        </MenuItems>
      </Menu>
    </div>
  );
}
