import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { formatDateSafe, type SprintItem } from '@/features/task-management';
import { translate } from '@/i18n';
import type { TaskDrag } from '../../hooks/useTaskDrag';
import type { SprintSection } from '../../types';
import { sprintStatusLabel } from '../../utils/backlogSections';

const ITEM_TONES = {
  selected:
    'border-blue-200 bg-blue-50/80 shadow-[0_16px_34px_-30px_rgba(37,99,235,0.32)] dark:border-blue-500/45 dark:bg-blue-500/10 dark:shadow-[0_16px_34px_-30px_rgba(37,99,235,0.65)]',
  dropTarget: 'border-cyan-300 bg-cyan-50 dark:border-cyan-500/55 dark:bg-cyan-500/10',
  idle: 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950/35 dark:hover:border-slate-700 dark:hover:bg-slate-900/80',
};

/** The backlog and every sprint; tasks of the open section can be dropped on another one. */
export function SectionList({
  sections,
  selectedSectionId,
  drag,
  onSelect,
  onDrop,
}: {
  sections: SprintSection[];
  selectedSectionId: string;
  drag: TaskDrag;
  onSelect: (sectionId: string) => void;
  onDrop: (section: SprintSection) => void;
}) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);

  const toneOf = (sectionId: string) => {
    if (sectionId === selectedSectionId) return ITEM_TONES.selected;
    return sectionId === drag.overSectionId ? ITEM_TONES.dropTarget : ITEM_TONES.idle;
  };

  return (
    <aside
      className={`self-start overflow-hidden rounded-md border shadow-[0_18px_46px_-42px_rgba(15,23,42,0.38)] xl:sticky xl:top-28 ${workspace.surface}`}
    >
      <div className={`border-b px-4 py-3 ${workspace.border} bg-white/70 dark:bg-slate-950/30`}>
        <div className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${workspace.textMuted}`}>
          {translate(locale, 'ui.taskBacklogList.sprints2')}
        </div>
        <div className={`mt-1 text-sm ${workspace.textSecondary}`}>
          {translate(locale, 'ui.taskBacklogList.backlogActiveHistoricalSprints')}
        </div>
      </div>
      <div className="max-h-[calc(100vh-260px)] overflow-y-auto p-2">
        {sections.map(section => (
          <button
            key={section.id}
            type="button"
            onDragOver={event => {
              if (!drag.taskId || section.status === 'completed') return;
              event.preventDefault();
              drag.setOverSectionId(section.id);
            }}
            onDragLeave={() => drag.leaveSection(section.id)}
            onDrop={event => {
              event.preventDefault();
              onDrop(section);
            }}
            onClick={() => onSelect(section.id)}
            className={`relative mb-2 w-full overflow-hidden rounded-md border px-3 py-3 text-left transition ${toneOf(section.id)}`}
          >
            {section.id === selectedSectionId ? (
              <span className="absolute inset-y-3 left-0 w-0.5 rounded-r-full bg-blue-500" />
            ) : null}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className={`truncate text-sm font-semibold ${workspace.textPrimary}`}>{section.title}</div>
                <div className={`mt-1 line-clamp-2 text-xs leading-5 ${workspace.textSecondary}`}>
                  {section.subtitle}
                </div>
              </div>
              <span className={`rounded-full border px-2 py-1 text-[11px] font-semibold ${workspace.badge}`}>
                {sprintStatusLabel(section.status, locale)}
              </span>
            </div>
            {section.sprint ? <SprintFacts sprint={section.sprint} /> : null}
          </button>
        ))}
      </div>
    </aside>
  );
}

function SprintFacts({ sprint }: { sprint: SprintItem }) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  if (!sprint.startDate && !sprint.endDate && sprint.capacityPoints == null) return null;
  return (
    <div className={`mt-3 grid grid-cols-2 gap-2 text-[11px] ${workspace.textSecondary}`}>
      <span>
        {translate(locale, 'ui.taskBacklogList.start')}:{' '}
        <span className={workspace.textPrimary}>{sprint.startDate ? formatDateSafe(sprint.startDate) : '-'}</span>
      </span>
      <span>
        {translate(locale, 'ui.taskBacklogList.end')}:{' '}
        <span className={workspace.textPrimary}>{sprint.endDate ? formatDateSafe(sprint.endDate) : '-'}</span>
      </span>
      <span className="col-span-2">
        {translate(locale, 'ui.taskBacklogList.capacity')}:{' '}
        <span className={workspace.textPrimary}>{sprint.capacityPoints ?? '-'} SP</span>
      </span>
    </div>
  );
}
