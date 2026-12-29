import type React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { getTaskDetail, updateTaskSprints, type SprintItem, type TaskItem } from '@/features/task-management';
import { translate, translateFor } from '@/i18n';
import { errorStatus } from '@/lib/api/errorShape';
import { getTaskSprintIds, hasSameSprints, normalizeSprintIds, withSprintIds } from '../utils/sprintMembership';
import { useBacklogNotifications } from './useBacklogNotifications';
import type { LoadBacklogSprints } from './useBacklogSprints';
import type { ProductScope } from './useProductScope';

const HTTP_CONFLICT = 409;

/** Saves which sprints a task belongs to and mirrors the result in the open section. */
export function useTaskSprintAssignments({
  productId,
  productScope,
  sprints,
  setSectionTasks,
  loadSprints,
}: {
  productId: number | null;
  productScope: ProductScope;
  sprints: SprintItem[];
  setSectionTasks: React.Dispatch<React.SetStateAction<TaskItem[]>>;
  loadSprints: LoadBacklogSprints;
}) {
  const { locale } = useI18n();
  const { notify, notifyError } = useBacklogNotifications();

  /** Replaces the memberships of a task. Throws when they changed on the server since the task was loaded. */
  const assignSprints = async (task: TaskItem, sprintIds: number[]) => {
    const isCurrent = productScope.capture(task.productId);
    const nextSprintIds = normalizeSprintIds(sprintIds);
    const latest = await getTaskDetail(task.id);
    if (latest.productId !== productId || !hasSameSprints(getTaskSprintIds(task), getTaskSprintIds(latest)))
      throw new Error(translateFor(locale.startsWith('tr'), 'ui.taskBacklogList.tasksSprintMembershipChanged'));
    if (!isCurrent()) throw new Error('Task scope expired');
    await updateTaskSprints(task.id, {
      sprintIds: nextSprintIds,
      expectedSprintRevision: task.sprintRevision ?? 0,
    });
    if (!isCurrent()) return;
    setSectionTasks(current =>
      current.map(item =>
        item.id === task.id
          ? { ...withSprintIds(item, nextSprintIds, sprints), sprintRevision: (item.sprintRevision ?? 0) + 1 }
          : item,
      ),
    );
  };

  const saveSprints = async (task: TaskItem, sprintIds: number[]) => {
    try {
      await assignSprints(task, sprintIds);
      await loadSprints(true);
      notify(
        translate(
          locale,
          sprintIds.length === 0 ? 'ui.taskBacklogList.taskMovedBacklog' : 'ui.taskBacklogList.taskSprintsUpdated',
        ),
        'success',
      );
    } catch (err: unknown) {
      console.error('Task sprint assignment error:', err);
      notifyError(err);
      if (errorStatus(err) === HTTP_CONFLICT) await loadSprints(true);
    }
  };

  return {
    assignSprints,
    addToSprint: (task: TaskItem, sprintId: number) => saveSprints(task, [...getTaskSprintIds(task), sprintId]),
    removeFromSprint: (task: TaskItem, sprintId: number) =>
      saveSprints(
        task,
        getTaskSprintIds(task).filter(id => id !== sprintId),
      ),
  };
}

export type AssignSprints = ReturnType<typeof useTaskSprintAssignments>['assignSprints'];
