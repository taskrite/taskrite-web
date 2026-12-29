import { AcceptanceCriteria } from './AcceptanceCriteria';
import { EpicChildrenPanel } from './EpicChildrenPanel';
import type { PlanningProps } from './planningProps';
import { TaskDependenciesPanel } from './TaskDependenciesPanel';

/** Acceptance criteria and dependencies, shown under the description in the task overview. */
export default function TaskPlanningSection({ selectedTask, locale, onSavePlanning }: PlanningProps) {
  // Empty sections shrink to small "+ add" buttons that share one row; filled ones take the full width.
  return (
    <div className="task-planning-compact">
      <AcceptanceCriteria selectedTask={selectedTask} locale={locale} onSavePlanning={onSavePlanning} />
      {selectedTask.taskType === 'epic' && (
        <EpicChildrenPanel epic={selectedTask} locale={locale} canEdit={Boolean(onSavePlanning)} />
      )}
      <TaskDependenciesPanel selectedTask={selectedTask} locale={locale} canEdit={Boolean(onSavePlanning)} />
    </div>
  );
}
