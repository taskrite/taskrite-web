import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { SprintItem, TaskItem } from '@/features/task-management';
import { translate } from '@/i18n';
import { fetchPlanningPage } from '../api/loadPlanningSnapshot';
import { saveBacklogOrder } from '../api/saveBacklogOrder';
import type { SprintSection } from '../types';
import { mergeBacklogPages, type BacklogQueryState } from '../utils/backlogNavigationState';
import { createSprintText } from '../utils/backlogText';
import { planSectionMove } from '../utils/planningAssignments';
import { withSprintIds } from '../utils/sprintMembership';
import { hidesTasks } from '../utils/taskFilters';
import { moveTaskTo, withBacklogRanks } from '../utils/taskOrder';
import { useBacklogNotifications } from './useBacklogNotifications';
import type { PlanningGroupState } from './useBacklogTaskState';
import type { MoveTasks, SelectedTask } from './useBulkSprintMove';
import type { ReadPlanningSnapshot } from './usePlanningGroupLoading';
import type { ProductScope } from './useProductScope';
import type { TaskDrag } from './useTaskDrag';
import type { TaskSelection } from './useTaskSelection';
import type { AssignSprints } from './useTaskSprintAssignments';

/** What a user can do with tasks on the planning board. Moves and reorders show at once and roll back on failure. */
export function usePlanningBoardActions({
  productId,
  productScope,
  view,
  sprints,
  planningSections,
  planningGroups,
  readSnapshot,
  selection,
  drag,
  saving,
  setSaving,
  assignSprints,
  moveTasks,
  refreshTasks,
}: {
  productId: number | null;
  productScope: ProductScope;
  view: BacklogQueryState;
  sprints: SprintItem[];
  planningSections: SprintSection[];
  planningGroups: PlanningGroupState;
  readSnapshot: ReadPlanningSnapshot;
  selection: TaskSelection;
  drag: TaskDrag;
  saving: boolean;
  setSaving: (saving: boolean) => void;
  assignSprints: AssignSprints;
  moveTasks: MoveTasks;
  refreshTasks: () => void;
}) {
  const { locale } = useI18n();
  const { notify, notifyError } = useBacklogNotifications();
  const [loadingMoreSectionId, setLoadingMoreSectionId] = React.useState<string | null>(null);
  const { tasks: groupTasks, setTasks, totals, setTotals, pages, setPages, applySnapshot } = planningGroups;

  const reload = async () => {
    const snapshot = await readSnapshot(pages);
    if (snapshot) applySnapshot(snapshot);
  };

  /** A manual order can only be saved for a complete, unfiltered list. */
  const canReorder = (sectionId: string) =>
    view.sort === 'manual' &&
    !saving &&
    !planningGroups.loading &&
    !hidesTasks(view) &&
    (groupTasks[sectionId]?.length ?? 0) === (totals[sectionId] ?? 0);

  const showOrder = (sectionId: string, tasks: TaskItem[]) =>
    setTasks(current => ({ ...current, [sectionId]: withBacklogRanks(tasks) }));

  const reorder = async (sectionId: string, taskId: number, targetTaskId: number) => {
    if (!canReorder(sectionId)) {
      notify(createSprintText(locale)('sortHint'), 'warning');
      return;
    }
    const previousTasks = groupTasks[sectionId] ?? [];
    const nextTasks = moveTaskTo(previousTasks, taskId, targetTaskId);
    if (!nextTasks) return;
    showOrder(sectionId, nextTasks);

    try {
      setSaving(true);
      if (!productId || !productScope.isCurrentProduct(productId)) throw new Error('Task scope expired');
      await saveBacklogOrder({
        productId,
        tasks: nextTasks,
        movedTaskId: taskId,
        isCurrent: productScope.capture(productId),
      });
      showOrder(sectionId, nextTasks);
    } catch (err: unknown) {
      if (productScope.isCurrentProduct(productId)) {
        setTasks(current => ({ ...current, [sectionId]: previousTasks }));
        notifyError(err);
        // The order may have been saved although the response was lost. Show what the server holds.
        try {
          await reload();
        } catch {
          /* The restored view remains available. */
        }
      }
    } finally {
      setSaving(false);
    }
  };

  /** Shows the task in its new section at once. Reports and rethrows a failure after restoring the board. */
  const moveToSection = async (task: TaskItem, source: SprintSection, target: SprintSection) => {
    if (!productScope.isCurrentProduct(task.productId) || (target.sprint && target.sprint.productId !== task.productId))
      return;
    if (target.status === 'completed') {
      notify(translate(locale, 'auto.taskBacklogPlanner_completedSprintLocked'), 'warning');
      return;
    }

    const nextSprintIds = planSectionMove(task, source, target);
    const movedTask = withSprintIds(task, nextSprintIds, sprints);
    const withoutTask = (items: TaskItem[] = []) => items.filter(item => item.id !== task.id);
    setTasks(current => ({
      ...current,
      [source.id]: withoutTask(current[source.id]),
      [target.id]: [movedTask, ...withoutTask(current[target.id])],
    }));
    setTotals(current => ({
      ...current,
      [source.id]: Math.max(0, (current[source.id] ?? 0) - 1),
      [target.id]: (current[target.id] ?? 0) + 1,
    }));

    try {
      setSaving(true);
      await assignSprints(task, nextSprintIds);
    } catch (err: unknown) {
      if (productScope.isCurrentProduct(task.productId)) {
        setTasks(groupTasks);
        setTotals(totals);
        notifyError(err);
      }
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const moveFromMenu = async (task: TaskItem, source: SprintSection, target: SprintSection) => {
    try {
      await moveToSection(task, source, target);
    } catch {
      /* moveToSection restores the board and reports the failure. */
    }
    if (productScope.isCurrentProduct(productId)) refreshTasks();
  };

  /** `targetTaskId` is the row under the pointer; without it the task was dropped on the section itself. */
  const dropOnSection = async (target: SprintSection, targetTaskId?: number) => {
    const source = planningSections.find(section => section.id === drag.sourceSectionRef.current);
    const task = source && groupTasks[source.id]?.find(item => item.id === drag.taskId);
    drag.end();
    if (!source || !task || saving || target.status === 'completed') return;

    if (source.id === target.id) {
      if (targetTaskId) await reorder(target.id, task.id, targetTaskId);
      return;
    }
    try {
      await moveToSection(task, source, target);
    } catch {
      /* moveToSection restores the board and reports the failure. */
    }
    try {
      await reload();
    } catch (err: unknown) {
      notifyError(err);
    }
  };

  const moveSelected = async (target: SprintSection) => {
    const selected = selection.taskIds.flatMap((taskId): SelectedTask[] => {
      const section = planningSections.find(item => item.id === selection.sourceSectionIds[taskId]);
      const task = section && groupTasks[section.id]?.find(item => item.id === taskId);
      return section && task ? [{ task, section }] : [];
    });
    await moveTasks(selected, target, {
      onFinished: failed => {
        selection.replace(
          failed.map(({ task }) => task.id),
          Object.fromEntries(failed.map(({ task, section }) => [task.id, section.id])),
        );
        if (failed.length === 0) selection.setTargetSectionId(null);
      },
      reload,
    });
  };

  const loadMore = async (section: SprintSection) => {
    if (!productId || loadingMoreSectionId) return;
    const isCurrent = productScope.capture(productId);
    const nextPage = (pages[section.id] ?? 1) + 1;
    try {
      setLoadingMoreSectionId(section.id);
      const result = await fetchPlanningPage(productId, section, nextPage);
      if (!isCurrent()) return;
      setTasks(current => ({
        ...current,
        [section.id]: mergeBacklogPages([current[section.id] ?? [], result.items]),
      }));
      setPages(current => ({ ...current, [section.id]: nextPage }));
      setTotals(current => ({ ...current, [section.id]: result.totalCount }));
    } catch (err: unknown) {
      if (isCurrent()) notifyError(err);
    } finally {
      if (isCurrent()) setLoadingMoreSectionId(null);
    }
  };

  return { canReorder, reorder, moveFromMenu, dropOnSection, moveSelected, loadMore, loadingMoreSectionId };
}

export type PlanningBoardActions = ReturnType<typeof usePlanningBoardActions>;
