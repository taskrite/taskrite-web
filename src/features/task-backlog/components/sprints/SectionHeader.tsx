import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { formatDateSafe, type SprintItem, type TaskItem } from '@/features/task-management';
import { parsePickerDate } from '@/features/task-management/utils/taskDisplay';
import { translate } from '@/i18n';
import type { SprintHistoryItem } from '../../api/sprintPlanningApi';
import type { SprintSection } from '../../types';
import { sectionPhaseLabel, sprintStatusLabel } from '../../utils/backlogSections';
import { createSprintText } from '../../utils/backlogText';
import { summarizeSprintTasks } from '../../utils/sprintPlanningModel';
import { buildSectionMetrics } from '../../utils/taskBacklogMetrics';
import { SprintNotes } from '../SprintNotes';
import { SprintReadout } from '../SprintReadout';
import { HiddenSectionMenu } from './HiddenSectionMenu';

const WORKFLOW_STATUS: Record<string, string> = { active: 'inprogress', completed: 'done' };

type SectionHeaderProps = {
  sections: SprintSection[];
  section: SprintSection;
  selectedSectionId: string;
  onSelectSection: (sectionId: string) => void;
  tasks: TaskItem[];
  totalCount: number;
  loading: boolean;
  isDone: (task: TaskItem) => boolean;
  today: Date;
  closure: SprintHistoryItem | null;
  saving: boolean;
  onStartSprint: (sprint: SprintItem) => void;
  onCompleteSprint: (sprint: SprintItem) => void;
};

/** Title, dates, progress and notes of the open section, with the one lifecycle step its sprint can take next. */
export function SectionHeader({
  sections,
  section,
  selectedSectionId,
  onSelectSection,
  tasks,
  totalCount,
  loading,
  isDone,
  today,
  closure,
  saving,
  onStartSprint,
  onCompleteSprint,
}: SectionHeaderProps) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const { sprint } = section;
  const lifecycleSteps: Record<string, { labelKey: string; run: (sprint: SprintItem) => void }> = {
    planned: { labelKey: 'auto.taskBacklogPlanner_start', run: onStartSprint },
    active: { labelKey: 'auto.taskBacklogPlanner_complete', run: onCompleteSprint },
  };
  const lifecycleStep = sprint && lifecycleSteps[sprint.status];

  return (
    <div className="border-b px-5 py-4 border-slate-200/80 bg-white/90 dark:border-slate-800 dark:bg-slate-950/50">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0">
          <div className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${workspace.textMuted}`}>
            {translate(locale, 'ui.taskBacklogList.selectedScope')}
          </div>
          <HiddenSectionMenu
            sections={sections}
            currentSection={section}
            selectedSectionId={selectedSectionId}
            taskCount={totalCount || tasks.length}
            onSelect={onSelectSection}
          />
          <div className={`mt-2 text-lg font-semibold ${workspace.textPrimary}`}>
            {section.title || translate(locale, 'ui.taskBacklogList.backlog4')}
          </div>
          <div className={`mt-2 max-w-3xl text-sm ${workspace.textSecondary}`}>{section.subtitle}</div>
          {sprint && lifecycleStep && (
            <button
              type="button"
              disabled={saving}
              onClick={() => lifecycleStep.run(sprint)}
              className={`mt-3 rounded-md border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${workspace.buttonSecondary}`}
            >
              {translate(locale, lifecycleStep.labelKey)}
            </button>
          )}
        </div>

        {sprint && <SprintDates sprint={sprint} />}
      </div>
      {!loading && (
        <SectionProgress
          section={section}
          tasks={tasks}
          totalCount={totalCount}
          isDone={isDone}
          today={today}
          closure={closure}
        />
      )}
    </div>
  );
}

function SprintDates({ sprint }: { sprint: SprintItem }) {
  const { locale } = useI18n();
  const sprintText = createSprintText(locale);
  const format = (date?: string | null) =>
    date && parsePickerDate(date) ? formatDateSafe(date) : sprintText('missingDate');
  return (
    <div className="sprint-detail-dates">
      <span>
        {sprintText('start')}: <strong>{format(sprint.startDate)}</strong>
      </span>
      <span>
        {sprintText('end')}: <strong>{format(sprint.endDate)}</strong>
      </span>
    </div>
  );
}

function SectionProgress({
  section,
  tasks,
  totalCount,
  isDone,
  today,
  closure,
}: Pick<SectionHeaderProps, 'section' | 'tasks' | 'totalCount' | 'isDone' | 'today' | 'closure'>) {
  const { locale } = useI18n();
  const { sprint, status } = section;
  return (
    <div className="mt-3">
      <div className="sprint-detail-dates">
        <span>{sectionPhaseLabel(section, locale)}</span>
        <strong className="task-workflow-status" data-status={WORKFLOW_STATUS[status] ?? 'todo'}>
          {sprintStatusLabel(status, locale)}
        </strong>
        <span>
          {createSprintText(locale)('unassigned')}:{' '}
          <strong>{buildSectionMetrics(section, tasks, isDone, today).unassignedCount}</strong>
        </span>
      </div>
      <SprintReadout
        summary={summarizeSprintTasks(tasks, isDone, today)}
        total={totalCount}
        target={sprint?.capacityPoints}
        locale={locale}
        closure={closure}
      />
      {sprint && (status === 'active' || status === 'completed') && (
        <SprintNotes key={sprint.id} sprint={sprint} locale={locale} />
      )}
    </div>
  );
}
