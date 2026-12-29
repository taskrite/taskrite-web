import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';

/** Theme, language and the class names that the GitLab screens share. */
export function useWorkspaceView() {
  const { theme } = useTheme();
  const { locale, t } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  return {
    theme,
    locale,
    t,
    workspace,
    inputClass: `w-full rounded-md border px-3 py-2.5 text-sm outline-none transition focus:ring-2 focus:ring-blue-500/20 ${workspace.input}`,
    /** Background of a small fact tile inside a soft panel. */
    tileClass: theme === 'dark' ? 'bg-slate-950/65' : 'bg-white/85',
    /** The active entry of a tab row or segmented control. */
    activeTabClass: theme === 'dark' ? 'bg-slate-100 text-slate-950' : 'bg-slate-900 text-white',
  };
}
