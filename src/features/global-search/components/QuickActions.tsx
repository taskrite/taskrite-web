import React from 'react';
import { SidebarIcon } from '@/components/icons/SidebarIcon';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { createTicketHref } from '@/features/support-tickets/utils/createTicketIntent';
import { createTaskHref } from '@/features/task-management/utils/editor/createTaskIntent';
import { translate } from '@/i18n';
import type { PaletteIcon } from '../utils/commands';
import { ROW_TONE } from './rowTone';

export function QuickActions({
  productId,
  canCreateTask,
  canCreateTicket,
  onOpen,
}: {
  productId: number;
  canCreateTask: boolean;
  canCreateTicket: boolean;
  onOpen: (href: string) => void;
}) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const title = translate(locale, 'ui.globalSearch.quickActions');
  return (
    <aside className={`min-h-0 border-t p-4 md:overflow-y-auto md:border-t-0 ${workspace.border}`} aria-label={title}>
      <h2 className={`mb-3 text-[11px] font-semibold uppercase tracking-wide ${workspace.textMuted}`}>{title}</h2>
      <div className="space-y-2">
        {canCreateTask && (
          <QuickAction
            icon="taskManagement"
            label={translate(locale, 'ui.globalSearch.createTask')}
            description={translate(locale, 'ui.globalSearch.titleAssigneeTaskProperties')}
            onClick={() => onOpen(createTaskHref(productId))}
          />
        )}
        {canCreateTicket && (
          <QuickAction
            icon="supportRequests"
            label={translate(locale, 'ui.globalSearch.createTicket')}
            description={translate(locale, 'ui.globalSearch.requestHelpDepartment')}
            onClick={() => onOpen(createTicketHref(productId))}
          />
        )}
      </div>
    </aside>
  );
}

function QuickAction({
  icon,
  label,
  description,
  onClick,
}: {
  icon: PaletteIcon;
  label: string;
  description: string;
  onClick: () => void;
}) {
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full gap-3 rounded-lg border p-3 text-left ${workspace.border} ${ROW_TONE}`}
    >
      <span aria-hidden="true" className={workspace.textMuted}>
        <SidebarIcon name={icon} />
      </span>
      <span className="min-w-0">
        <span className={`block text-sm font-semibold ${workspace.textPrimary}`}>{label}</span>
        <span className={`mt-1 block text-xs leading-5 ${workspace.textSecondary}`}>{description}</span>
      </span>
    </button>
  );
}
