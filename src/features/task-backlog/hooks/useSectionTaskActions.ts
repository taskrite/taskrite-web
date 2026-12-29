import { useI18n } from '@/context/LanguageContext';
import { fetchTaskSummaryPage, type TaskItem } from '@/features/task-management';
import { translate } from '@/i18n';
import { saveBacklogOrder } from '../api/saveBacklogOrder';
import type { SprintSection } from '../types';
import { planSectionMove } from '../utils/planningAssignments';
import { moveTaskTo, withBacklogRanks } from '../utils/taskOrder';
import { useBacklogNotifications } from './useBacklogNotifications';
import type { LoadBacklogSprints } from './useBacklogSprints';
import type { SectionTaskState } from './useBacklogTaskState';
import type { MoveTasks } from './useBulkSprintMove';
import type { ProductScope } from './useProductScope';
import type { TaskDrag } from './useTaskDrag';
import type { TaskSelection } from './useTaskSelection';
import type { AssignSprints } from './useTaskSprintAssignments';

/** Reordering and moving tasks of the section that is open in the sprints tab. */
export function useSectionTaskActions({
  productId,
  productScope,
  currentSection,
  sectionTasks,
  selection,
  drag,
  saving,
  setSaving,
  assignSprints,
  moveTasks,
  loadSprints,
}: {
  productId: number | null;
  productScope: ProductScope;
  currentSection: SprintSection;
  sectionTasks: SectionTaskState;
  selection: TaskSelection;
  drag: TaskDrag;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  assignSprints: AssignSprints;
  moveTasks: MoveTasks;
  loadSprints: LoadBacklogSprints;
}) {
  const { locale } = useI18n();
  const { notify, notifyError } = useBacklogNotifications();
  const { tasks, setTasks, page, pageSize, setTotalCount, showPage } = sectionTasks;

  const reorder = async (taskId: number, targetTaskId: number) => {
    if (saving) return;
    const nextTasks = moveTaskTo(tasks, taskId, targetTaskId);
    if (!nextTasks) return;
    const offset = (page - 1) * pageSize;
    setTasks(withBacklogRanks(nextTasks, offset));
    try {
      setSaving(true);
      if (!productId || !productScope.isCurrentProduct(productId)) throw new Error('Task scope expired');
      await saveBacklogOrder({
        productId,
        tasks: nextTasks,
        movedTaskId: taskId,
        offset,
        isCurrent: productScope.capture(productId),
      });
      notify(translate(locale, 'auto.taskBacklogPlanner_orderSaved'), 'success');
    } catch (err: unknown) {
      setTasks(tasks);
      notifyError(err);
    } finally {
      setSaving(false);
    }
  };

  const moveToSection = async (task: TaskItem, target: SprintSection) => {
    if (target.status === 'completed') {
      notify(translate(locale, 'auto.taskBacklogPlanner_completedSprintLocked'), 'warning');
      return;
    }
    await assignSprints(task, planSectionMove(task, currentSection, target));
    setTasks(current => current.filter(item => item.id !== task.id));
    setTotalCount(current => Math.max(0, current - 1));
    notify(translate(locale, 'auto.taskBacklogPlanner_tasksMoved', { count: 1 }), 'success');
  };

  const dropOnSection = async (target: SprintSection) => {
    const task = tasks.find(item => item.id === drag.taskId);
    drag.end();
    if (!task || target.id === currentSection.id) return;
    try {
      setSaving(true);
      await moveToSection(task, target);
      await loadSprints(true);
    } catch (err: unknown) {
      notifyError(err);
    } finally {
      setSaving(false);
    }
  };

  const dropOnTask = async (targetTaskId: number) => {
    const taskId = drag.taskId;
    drag.end();
    if (taskId) await reorder(taskId, targetTaskId);
  };

  const moveSelected = async (target: SprintSection) => {
    if (!productId) return;
    const selected = tasks
      .filter(task => selection.taskIds.includes(task.id))
      .map(task => ({ task, section: currentSection }));
    await moveTasks(selected, target, {
      onFinished: failed => selection.replace(failed.map(({ task }) => task.id)),
      reload: async () =>
        showPage(
          await fetchTaskSummaryPage(productId, {
            sprintId: currentSection.sprintId ?? 0,
            page,
            pageSize,
          }),
        ),
    });
  };

  return { dropOnSection, dropOnTask, moveSelected };
}

export type SectionTaskActions = ReturnType<typeof useSectionTaskActions>;
