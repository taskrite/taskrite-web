import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';
import type { SprintSection } from '../../types';
import { sprintStatusLabel } from '../../utils/backlogSections';

/** The former section picker of the sprints tab. It is always hidden: the section list replaced it. */
export function HiddenSectionMenu({
  sections,
  currentSection,
  selectedSectionId,
  taskCount,
  onSelect,
}: {
  sections: SprintSection[];
  currentSection: SprintSection;
  selectedSectionId: string;
  taskCount: number;
  onSelect: (sectionId: string) => void;
}) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const [open, setOpen] = React.useState(false);

  return (
    <div className="hidden">
      <button
        type="button"
        onClick={() => setOpen(current => !current)}
        className={`inline-flex items-center gap-2 text-left text-lg font-semibold transition ${workspace.textPrimary} hover:opacity-80`}
      >
        <span className="border-b border-current border-dashed leading-tight">
          {currentSection.title || translate(locale, 'ui.taskBacklogList.backlog3')}
        </span>
        <span className={`text-xs ${workspace.textMuted}`}>⌄</span>
      </button>

      {open && (
        <div className="absolute left-0 top-full z-20 mt-2 min-w-[280px] overflow-hidden rounded-xl border shadow-lg border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
          <div className="border-b px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.16em] border-tr-border text-slate-500">
            {translate(locale, 'ui.taskBacklogList.backlogSprints')}
          </div>
          <div className="max-h-[320px] overflow-y-auto py-1">
            {sections.map(section => {
              const selected = selectedSectionId === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => {
                    onSelect(section.id);
                    setOpen(false);
                  }}
                  className={`flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition ${selected ? 'bg-tr-surface-muted' : 'hover:bg-tr-surface-hover'}`}
                >
                  <div className="min-w-0">
                    <div className={`text-sm font-semibold ${workspace.textPrimary}`}>{section.title}</div>
                    <div className={`mt-1 truncate text-xs ${workspace.textSecondary}`}>{section.subtitle}</div>
                  </div>
                  <div className="flex flex-col items-end gap-1 text-[11px]">
                    <span className={`rounded-full border px-2 py-1 font-semibold ${workspace.badge}`}>
                      {sprintStatusLabel(section.status, locale)}
                    </span>
                    <span className={workspace.textMuted}>
                      {selected ? taskCount : '—'} {translate(locale, 'ui.taskBacklogList.tasks2')}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
