import React from 'react';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';
import { GO_SHORTCUTS, type NavigationTarget } from '../utils/commands';

type Shortcut = { keys: string; label: string };

/** Lists only the shortcuts that work for this user. */
export function ShortcutsDialog({
  open,
  onClose,
  navigationTargets,
  canCreateTask,
}: {
  open: boolean;
  onClose: () => void;
  navigationTargets: NavigationTarget[];
  canCreateTask: boolean;
}) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const title = translate(locale, 'ui.globalSearch.keyboardShortcuts');
  const shortcuts: Shortcut[] = [
    { keys: 'Ctrl / ⌘ K', label: translate(locale, 'ui.globalSearch.searchCommandCenter') },
    ...(canCreateTask ? [{ keys: 'C', label: translate(locale, 'ui.globalSearch.newTask') }] : []),
    ...GO_SHORTCUTS.flatMap(({ key, path }) => {
      const target = navigationTargets.find(candidate => candidate.path === path);
      return target ? [{ keys: `G ${key.toUpperCase()}`, label: translate(locale, `sidebar.${target.label}`) }] : [];
    }),
    { keys: '?', label: translate(locale, 'ui.globalSearch.list') },
  ];

  return (
    <EnterpriseModal
      theme={theme}
      open={open}
      onClose={onClose}
      ariaLabel={title}
      className="max-w-[420px] p-5"
      overlayClassName="z-[9998]"
    >
      <h1 className={`mb-3 text-sm font-semibold ${workspace.textPrimary}`}>{title}</h1>
      <dl className="space-y-2">
        {shortcuts.map(({ keys, label }) => (
          <div key={keys} className="flex items-center justify-between gap-4 text-sm">
            <dt className={workspace.textSecondary}>{label}</dt>
            <dd>
              <kbd
                className={`rounded border px-1.5 py-0.5 font-mono text-xs ${workspace.border} ${workspace.textPrimary}`}
              >
                {keys}
              </kbd>
            </dd>
          </div>
        ))}
      </dl>
      <p className={`mt-4 text-xs ${workspace.textMuted}`}>
        {translate(locale, 'ui.globalSearch.shortcutsOffInsideText')}
      </p>
    </EnterpriseModal>
  );
}
