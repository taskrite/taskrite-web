import React from 'react';
import { SidebarIcon } from '@/components/icons/SidebarIcon';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';
import type { NavigationTarget } from '../utils/commands';
import { ROW_TONE } from './rowTone';

const SUGGESTED_SCREENS = new Set(['taskManagement', 'taskBacklog', 'calendar', 'supportRequests']);

/** Shown until the user has typed something that can be searched. */
export function SuggestedNavigation({
  screens,
  onOpen,
}: {
  screens: readonly NavigationTarget[];
  onOpen: (path: string) => void;
}) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  return (
    <>
      <h2 className={`mb-2 text-[11px] font-semibold uppercase tracking-wide ${workspace.textMuted}`}>
        {translate(locale, 'ui.globalSearch.suggestedNavigation')}
      </h2>
      <div className="space-y-1">
        {screens
          .filter(screen => SUGGESTED_SCREENS.has(screen.label))
          .map(screen => (
            <button
              key={screen.path}
              type="button"
              onClick={() => onOpen(screen.path)}
              className={`flex w-full items-center gap-3 rounded-lg p-3 text-left text-sm ${workspace.textPrimary} ${ROW_TONE}`}
            >
              <span aria-hidden="true" className={workspace.textMuted}>
                <SidebarIcon name={screen.icon} />
              </span>
              <span className="flex-1">{translate(locale, `sidebar.${screen.label}`)}</span>
              <span aria-hidden="true" className={workspace.textMuted}>
                ↗
              </span>
            </button>
          ))}
      </div>
      <p className={`mt-4 px-3 text-xs leading-5 ${workspace.textMuted}`}>
        {translate(locale, 'ui.globalSearch.typeLeast2Characters')}
      </p>
    </>
  );
}
