import React from 'react';
import UserAvatar from '@/components/ui/UserAvatar';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { DeliveryItem } from '../api/deliveryControlApi';
import { assigneeAvatarUrl, isUnassigned } from '../utils/workItem';

const AVATAR_RING = { light: 'ring-slate-200', dark: 'ring-slate-700' };
const MISSING_OWNER = { light: 'text-amber-700', dark: 'text-amber-300' };

export function OwnerCell({ item }: { item: DeliveryItem }) {
  const { t } = useI18n();
  const { theme } = useTheme();
  const unassigned = isUnassigned(item);
  const owner = unassigned ? t('deliveryWorkspace.noOwner') : item.assignee;

  return (
    <div className="flex min-w-0 items-center gap-2">
      {unassigned ? (
        <span className="tr-avatar-empty" aria-hidden="true" />
      ) : (
        <UserAvatar
          displayName={item.assignee}
          profileImageUrl={assigneeAvatarUrl(item)}
          size="xs"
          roundedClassName="rounded-md"
          className={`ring-1 ${AVATAR_RING[theme]}`}
          isDark={theme === 'dark'}
        />
      )}
      <span
        title={owner}
        className={`truncate text-xs font-medium ${unassigned ? MISSING_OWNER[theme] : getWorkspaceStyles(theme).textSecondary}`}
      >
        {owner}
      </span>
    </div>
  );
}
