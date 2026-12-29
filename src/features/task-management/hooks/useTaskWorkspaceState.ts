import { useCallback, useRef, useState } from 'react';
import type { TaskDetailTab } from '../components/detail/TaskDetailDrawer';
import type { Task } from '../types';

const EMPTY_TASK_FORM: Partial<Task> = {
  title: '',
  description: '',
  status: 'todo',
  priority: 'medium',
  assignee: '',
  dueDate: '',
  tags: '',
  branchName: '',
};

export type TaskWorkspaceState = ReturnType<typeof useTaskWorkspaceState>;

/**
 * Every copy of a task the workspace holds: the board list, the open detail and the editor with its form. Moves,
 * realtime events and saves have to keep these copies in step, so they live together.
 * `scope` names the signed-in user and product; the deleted-task guards are dropped when it changes.
 */
export function useTaskWorkspaceState(scope: string) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [showTaskDetail, setShowTaskDetail] = useState(false);
  const [editDetailTab, setEditDetailTab] = useState<TaskDetailTab>('edit');
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [formData, setFormData] = useState<Partial<Task>>(EMPTY_TASK_FORM);

  /** The open task as async handlers and hub events must see it, without waiting for a render. */
  const selectedTaskRef = useRef<Task | null>(null);
  /** Task whose detail the URL or the embedding page already opened, so it is not opened twice. */
  const openedDetailTaskIdRef = useRef<number | null>(null);
  const deletedCommentIdsRef = useRef<Set<number>>(new Set());
  const deletedTaskIdsRef = useRef(new Set<number>());
  const deletedTaskScopeRef = useRef('');
  if (deletedTaskScopeRef.current !== scope) {
    deletedTaskIdsRef.current.clear();
    deletedTaskScopeRef.current = scope;
  }

  /** Empties the workspace when the server refuses access to the product's tasks. */
  const clearTasks = useCallback(() => {
    setTasks([]);
    setSelectedTask(null);
    setEditingTask(null);
    setShowTaskDetail(false);
  }, []);

  /** Shows a saved change on the board and in the open detail. */
  const patchTask = useCallback((taskId: number, patch: Partial<Task>) => {
    setTasks(current => current.map(task => (task.id === taskId ? { ...task, ...patch } : task)));
    setSelectedTask(current => (current?.id === taskId ? { ...current, ...patch } : current));
  }, []);

  /** The live copy of a task when it is the open one, otherwise the given copy. */
  const latestCopy = useCallback(
    (task: Task) => (selectedTaskRef.current?.id === task.id ? selectedTaskRef.current : task),
    [],
  );

  return {
    tasks,
    setTasks,
    selectedTask,
    setSelectedTask,
    showTaskDetail,
    setShowTaskDetail,
    editDetailTab,
    setEditDetailTab,
    editingTask,
    setEditingTask,
    formData,
    setFormData,
    selectedTaskRef,
    openedDetailTaskIdRef,
    deletedCommentIdsRef,
    deletedTaskIdsRef,
    deletedTaskScopeRef,
    clearTasks,
    patchTask,
    latestCopy,
  };
}
