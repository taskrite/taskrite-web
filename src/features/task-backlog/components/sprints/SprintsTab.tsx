import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { SprintItem } from '@/features/task-management';
import { translate } from '@/i18n';
import type { SprintHistoryItem } from '../../api/sprintPlanningApi';
import { isTaskDone } from '../../utils/taskWorkflow';
import { HiddenSprintOverview } from './HiddenSprintOverview';
import { SectionHeader } from './SectionHeader';
import { SectionList } from './SectionList';
import { SectionTaskTable, type SectionTaskTableProps } from './SectionTaskTable';

type SprintsTabProps = SectionTaskTableProps & {
  productName: string | null | undefined;
  selectedSectionId: string;
  onSelectSection: (sectionId: string) => void;
  /** What a completed sprint looked like when it was closed. */
  closure: SprintHistoryItem | null;
  onPlanSprint: () => void;
  onStartSprint: (sprint: SprintItem) => void;
  onCompleteSprint: (sprint: SprintItem) => void;
};

/** Every section on the left, the selected one with its tasks on the right. */
export function SprintsTab({
  productName,
  selectedSectionId,
  onSelectSection,
  closure,
  onPlanSprint,
  onStartSprint,
  onCompleteSprint,
  ...table
}: SprintsTabProps) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const { sections, currentSection, sectionTasks, sprints, columns, today, drag, saving, actions } = table;

  return (
    <>
      <div className="px-4 py-4 sm:px-6 lg:px-8">
        <HiddenSprintOverview
          productName={productName}
          sectionTitle={currentSection.title || translate(locale, 'ui.taskBacklogList.backlog2')}
          taskCount={sectionTasks.totalCount || sectionTasks.tasks.length}
          sprintCount={sprints.length}
          onPlanSprint={onPlanSprint}
        />
      </div>

      <div className="px-4 pb-4 sm:px-6 lg:px-8">
        <div className="grid gap-4 xl:grid-cols-[320px_minmax(0,1fr)]">
          <SectionList
            sections={sections}
            selectedSectionId={selectedSectionId}
            drag={drag}
            onSelect={onSelectSection}
            onDrop={section => void actions.dropOnSection(section)}
          />

          <div
            className={`overflow-hidden rounded-md border shadow-[0_18px_46px_-42px_rgba(15,23,42,0.38)] ${workspace.surface}`}
          >
            <div className="bg-white dark:bg-slate-950/20">
              <SectionHeader
                sections={sections}
                section={currentSection}
                selectedSectionId={selectedSectionId}
                onSelectSection={onSelectSection}
                tasks={sectionTasks.tasks}
                totalCount={sectionTasks.totalCount}
                loading={sectionTasks.loading}
                isDone={task => isTaskDone(task, columns)}
                today={today}
                closure={closure}
                saving={saving}
                onStartSprint={onStartSprint}
                onCompleteSprint={onCompleteSprint}
              />
              <div className="px-4 py-4">
                <SectionTaskTable {...table} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
