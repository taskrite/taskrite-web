type ThemeMode = 'light' | 'dark' | boolean;

const resolveDark = (theme: ThemeMode) => theme === true || theme === 'dark';

export const getWorkspaceStyles = (theme: ThemeMode) => {
  const isDark = resolveDark(theme);

  return {
    isDark,
    // Semantic CSS hooks for gradual page migration. Existing class-string values
    // below intentionally remain stable so current modules can opt in safely.
    foundation: {
      pageCanvas: 'tr-page-canvas',
      surfacePanel: 'tr-surface-panel',
      pageTitle: 'tr-page-title',
      sectionTitle: 'tr-section-title',
      secondaryText: 'tr-text-secondary',
      caption: 'tr-text-caption',
      numeric: 'tr-numeric',
    },
    pageBg: 'bg-[#F3F5F9] dark:bg-slate-950',
    pageAltBg: 'bg-tr-surface',
    shell: 'bg-[#F3F5F9] text-slate-900 dark:bg-slate-950 dark:text-slate-100',
    surface: 'bg-tr-surface border-tr-border shadow-sm',
    surfaceRaised: 'bg-tr-surface border-tr-border shadow-md',
    surfaceMuted: 'bg-slate-50/92 border-slate-200/90 dark:bg-slate-950/88 dark:border-slate-800/90',
    surfaceSoft: 'bg-white/76 border-slate-200/80 dark:bg-slate-900/72 dark:border-slate-800/80',
    headerSurface:
      'bg-white/92 border-slate-200/90 backdrop-blur-xl dark:bg-slate-900/95 dark:border-slate-800/90 dark:backdrop-blur-xl',
    toolbar: 'bg-white/92 border-slate-200/90 dark:bg-slate-900/92 dark:border-slate-800/90',
    modal: 'bg-tr-surface border-tr-border shadow-xl',
    drawer: 'bg-tr-surface border-tr-border shadow-xl',
    border: 'border-tr-border',
    borderStrong: 'border-slate-300 dark:border-slate-700',
    textPrimary: 'text-tr-text-primary',
    textSecondary: 'text-slate-600 dark:text-slate-400',
    textMuted: 'text-tr-text-tertiary',
    textLabel: 'text-tr-text-secondary',
    textBodyMuted: 'text-tr-text-secondary',
    input:
      'border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-blue-500/8 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-slate-600 dark:focus:ring-2 dark:focus:ring-blue-500/10',
    inputSoft:
      'border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-blue-500/8 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-slate-600 dark:focus:ring-2 dark:focus:ring-blue-500/10',
    tab: 'bg-slate-100/80 text-slate-700 border-slate-200 dark:bg-slate-950 dark:text-slate-300 dark:border-slate-800',
    tableHeader: 'bg-tr-surface-muted text-slate-500 border-tr-border',
    hover: 'hover:bg-slate-50 dark:hover:bg-slate-800/60',
    buttonSecondary: 'border-tr-border bg-tr-surface text-tr-text-secondary hover:bg-tr-surface-hover',
    buttonGhost:
      'text-slate-500 hover:text-slate-700 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800',
    buttonPrimary:
      'tr-button-primary bg-blue-600 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50',
    badge: 'bg-tr-surface-muted border-tr-border text-tr-text-secondary',
    badgeAccent:
      'bg-blue-50/80 border-blue-200 text-blue-700 dark:bg-blue-950/25 dark:border-blue-500/15 dark:text-blue-300',
  };
};
