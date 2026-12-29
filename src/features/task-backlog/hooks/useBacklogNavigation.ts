import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { SprintItem, TaskItem } from '@/features/task-management';
import { readBacklogTaskId } from '../utils/backlogNavigationState';
import { sprintSectionId } from '../utils/backlogSections';

/** Opens and closes what lies on top of or next to the board: a task's detail and a sprint's own page. */
export function useBacklogNavigation({
  onBeforeLeave,
  onTaskClosed,
}: {
  /** Remembers the board before a task covers or uncovers it. */
  onBeforeLeave: () => void;
  onTaskClosed: () => void;
}) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();

  const openTask = React.useCallback(
    (task: TaskItem) => {
      onBeforeLeave();
      const params = new URLSearchParams(search);
      params.set('backlogTaskId', String(task.id));
      params.set('bkRestore', '1');
      navigate({ pathname, search: `?${params.toString()}` });
    },
    [navigate, onBeforeLeave, pathname, search],
  );

  const closeTask = React.useCallback(() => {
    onBeforeLeave();
    const params = new URLSearchParams(search);
    params.delete('backlogTaskId');
    const nextSearch = params.toString();
    navigate({ pathname, search: nextSearch ? `?${nextSearch}` : '' }, { replace: true });
    onTaskClosed();
  }, [navigate, onBeforeLeave, onTaskClosed, pathname, search]);

  const openSprint = (sprint: SprintItem) => {
    const params = new URLSearchParams(search);
    params.set('tab', 'sprints');
    params.set('section', sprintSectionId(sprint.id));
    navigate({ pathname, search: params.toString() });
  };

  return { openTaskId: readBacklogTaskId(search), openTask, closeTask, openSprint };
}
