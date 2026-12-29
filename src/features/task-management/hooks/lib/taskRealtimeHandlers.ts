import type { MutableRefObject } from 'react';
import { field, int, text, textOrNull } from '@/lib/api/payload';
import { toTaskOrderRanks } from '../../api/taskApi';
import { normalizeTask, type SprintItem } from '../../api/taskData';
import type { CdnFile, ProductColumn, SubTask, Task } from '../../types';
import { applyBoardRanks } from '../../utils/board/boardOrdering';
import { taskBelongsToSprint } from '../../utils/board/boardSelectors';
import { upsertCdnFile } from '../../utils/cdnFileState';
import { consumeLocalTaskCreate } from '../../utils/realtime/localTaskEchoes';
import {
  isStaleTaskRealtimeUpdate,
  mergeRealtimeTaskIntoList,
  mergeRealtimeTaskUpdate,
  mergeSubtasksUnique,
  mergeTaskAttachmentsUnique,
  mergeTaskCommentsNewestFirst,
} from '../../utils/realtime/taskManagementStateUtils';
import {
  isTaskRevision,
  parseCdnFile,
  parseColumnDeleted,
  parseColumnOrders,
  parseCommentAdded,
  parseProductColumn,
  parseSubTaskCreated,
  parseSubTaskUpdated,
  reorderColumns,
  toTaskAttachment,
  upsertColumn,
} from './taskRealtimePayloads';
import type { StateSetter } from './workspaceTypes';
import { toWorkspaceTask } from './workspaceTask';

const TASK_NOTICE_MS = 3500;
const SHORT_NOTICE_MS = 2500;
const REORDER_NOTICE_MS = 2000;

export type RealtimeNotify = (
  message: string,
  type?: 'error' | 'success' | 'warning' | 'info',
  duration?: number,
  title?: string,
) => void;
export type RealtimeHandlers = Record<string, (payload: unknown) => void>;

/** What the hub handlers read and change; one context lives as long as one subscription. */
export type TaskRealtimeContext = {
  currentProductId: number;
  currentSprint: SprintItem | null | undefined;
  /** The server sends revisions, so an event without a valid one cannot be ordered and triggers a recovery instead. */
  taskRevisionRequired: boolean;
  /** Tasks deleted while this product is open; a late event must not bring them back. */
  tombstones: Set<number>;
  /** Newest revision seen per task. */
  latestVersions: Map<number, string>;
  deletedTaskIdsRef: MutableRefObject<Set<number>> | undefined;
  /** The open task without waiting for a render. */
  selectedTaskRef: MutableRefObject<Task | null>;
  setTasks: StateSetter<Task[]>;
  setSelectedTask: StateSetter<Task | null>;
  setShowTaskDetail: StateSetter<boolean>;
  setEditingTask: StateSetter<Task | null>;
  setSubtasks: StateSetter<SubTask[]>;
  setCdnFiles: StateSetter<CdnFile[]>;
  setColumns: StateSetter<ProductColumn[]>;
  addNotification: RealtimeNotify;
  t: (key: string) => string;
  /** Schedules a full reload when an event cannot be trusted. */
  recoverRevision: () => void;
  /** Schedules a refresh of the board summary, whose counters changed. */
  refreshSummary: () => void;
};

/** One broken event must not stop the ones after it. */
const guarded =
  (handlerName: string, handle: (payload: unknown) => void) =>
  (payload: unknown): void => {
    try {
      handle(payload);
    } catch (error) {
      console.error(`${handlerName} error`, error);
    }
  };

const patchBoardTask = ({ setTasks }: TaskRealtimeContext, taskId: number, change: (task: Task) => Task) =>
  setTasks(current => current.map(task => (task.id === taskId ? change(task) : task)));

const patchOpenTask = (
  { selectedTaskRef, setSelectedTask }: TaskRealtimeContext,
  taskId: number,
  change: (task: Task) => Task,
) => {
  if (selectedTaskRef.current?.id === taskId) setSelectedTask(current => (current ? change(current) : current));
};

export function createTaskHandlers(context: TaskRealtimeContext): RealtimeHandlers {
  const { currentProductId, currentSprint, taskRevisionRequired, tombstones, latestVersions, recoverRevision } =
    context;
  const { deletedTaskIdsRef, selectedTaskRef, addNotification, t } = context;
  const { setTasks, setSelectedTask, setShowTaskDetail, setEditingTask } = context;

  const isElsewhere = (productId: unknown) => Boolean(productId) && Number(productId) !== currentProductId;
  const isDeleted = (taskId: number) => tombstones.has(taskId) || Boolean(deletedTaskIdsRef?.current.has(taskId));

  const onOrderChanged = (raw: unknown) => {
    if (Number(field(raw, 'productId', 'ProductId')) !== currentProductId) return;
    if (String(field(raw, 'scope', 'Scope') ?? '') !== 'board') return;
    const ranks = toTaskOrderRanks(raw);
    if (ranks.length) setTasks(current => applyBoardRanks(current, ranks));
  };

  const onCreated = (raw: unknown) => {
    const task = toWorkspaceTask(normalizeTask(raw));
    if (isElsewhere(task.productId) || isDeleted(task.id)) return;
    if (taskRevisionRequired && !task.revision) {
      recoverRevision();
      return;
    }
    if (task.revision) latestVersions.set(task.id, task.revision.toUpperCase());
    if (currentSprint && !taskBelongsToSprint(task, currentSprint.id)) return;
    setTasks(current => (current.some(item => item.id === task.id) ? current : [task, ...current]));
    // The person who created the task already saw the save confirmation; only others get this notice.
    if (!consumeLocalTaskCreate(task.title))
      addNotification(
        `${t('common.taskCreated')}: ${task.title || task.id}`,
        'info',
        TASK_NOTICE_MS,
        t('common.newTask'),
      );
  };

  const onUpdated = (raw: unknown) => {
    const task = toWorkspaceTask(normalizeTask(raw));
    if (isElsewhere(task.productId) || isDeleted(task.id)) return;
    if (taskRevisionRequired && !isTaskRevision(task.revision)) {
      recoverRevision();
      return;
    }
    if (task.revision) {
      const version = task.revision.toUpperCase();
      if (version < (latestVersions.get(task.id) ?? '')) return;
      latestVersions.set(task.id, version);
    }
    if (currentSprint && !taskBelongsToSprint(task, currentSprint.id)) {
      setTasks(current => current.filter(item => item.id !== task.id || isStaleTaskRealtimeUpdate(task, item)));
    } else {
      setTasks(current => mergeRealtimeTaskIntoList(current, task));
    }
    // Sprint filtering applies to the board, not to a directly opened task: a recovery request may precede a newer
    // event for a task outside the sprint. Merging keeps comments and attachments the event does not carry.
    const merge = (current: Task | null) =>
      current?.id === task.id ? mergeRealtimeTaskUpdate(current, task) : current;
    setSelectedTask(merge);
    setEditingTask(merge);
  };

  const onDeleted = (raw: unknown) => {
    const id = Number(field(raw, 'id', 'Id') ?? raw);
    if (Number.isNaN(id) || isElsewhere(field(raw, 'productId', 'ProductId'))) return;
    const revision = textOrNull(raw, 'revision', 'Revision');
    if (taskRevisionRequired && !isTaskRevision(revision)) {
      recoverRevision();
      return;
    }
    if (revision) {
      const currentRevision =
        selectedTaskRef.current?.id === id ? selectedTaskRef.current.revision : latestVersions.get(id);
      if (currentRevision && revision.toUpperCase() < currentRevision.toUpperCase()) return;
    }
    const deletedHere = deletedTaskIdsRef?.current.has(id) ?? false;
    tombstones.add(id);
    deletedTaskIdsRef?.current.add(id);
    setTasks(current => current.filter(task => task.id !== id));
    if (selectedTaskRef.current?.id === id) {
      setSelectedTask(null);
      setShowTaskDetail(false);
      setEditingTask(null);
    }
    if (!deletedHere) addNotification(t('common.taskDeleted'), 'info', SHORT_NOTICE_MS);
  };

  return {
    TaskOrderChanged: guarded('handleTaskOrderChanged', onOrderChanged),
    TaskCreated: guarded('handleTaskCreated', onCreated),
    TaskUpdated: guarded('handleTaskUpdated', onUpdated),
    TaskDeleted: guarded('handleTaskDeleted', onDeleted),
  };
}

export function createCommentHandlers(context: TaskRealtimeContext): RealtimeHandlers {
  const onAdded = (raw: unknown) => {
    context.refreshSummary();
    const { taskId, comment } = parseCommentAdded(raw);
    if (!taskId) return;
    const addComment = (task: Task): Task => ({
      ...task,
      comments: mergeTaskCommentsNewestFirst([comment], Array.isArray(task.comments) ? task.comments : []),
    });
    patchBoardTask(context, taskId, addComment);
    patchOpenTask(context, taskId, addComment);
  };

  const onDeleted = (raw: unknown) => {
    context.refreshSummary();
    const commentId = int(raw, 'Id', 'id');
    const taskId = int(raw, 'TaskId', 'taskId');
    if (!commentId || !taskId) return;
    const removeComment = (task: Task): Task => ({
      ...task,
      comments: task.comments.filter(comment => comment.id !== commentId),
    });
    patchBoardTask(context, taskId, removeComment);
    patchOpenTask(context, taskId, removeComment);
  };

  return {
    TaskCommentAdded: guarded('handleTaskCommentAdded', onAdded),
    TaskCommentDeleted: guarded('handleTaskCommentDeleted', onDeleted),
  };
}

export function createSubTaskHandlers(context: TaskRealtimeContext): RealtimeHandlers {
  const { selectedTaskRef, setSubtasks, refreshSummary } = context;
  /** The subtasks panel holds its own list next to the copy the open task carries. */
  const patchPanel = (taskId: number, change: (subtasks: SubTask[]) => SubTask[]) => {
    if (selectedTaskRef.current?.id === taskId) setSubtasks(change);
  };

  const onCreated = (raw: unknown) => {
    refreshSummary();
    const created = parseSubTaskCreated(raw);
    if (!created.taskId || !created.id) return;
    const add = (subtasks: SubTask[]) => mergeSubtasksUnique(subtasks, [created]);
    patchBoardTask(context, created.taskId, task => ({
      ...task,
      subtasks: add(Array.isArray(task.subtasks) ? task.subtasks : []),
    }));
    patchPanel(created.taskId, add);
    patchOpenTask(context, created.taskId, task => ({ ...task, subtasks: add(task.subtasks || []) }));
  };

  const onUpdated = (raw: unknown) => {
    refreshSummary();
    const updated = parseSubTaskUpdated(raw);
    if (!updated.id || !updated.taskId) return;
    const update = (subtasks: SubTask[]) =>
      subtasks.map(subtask => (Number(subtask.id) === updated.id ? { ...subtask, ...updated } : subtask));
    patchBoardTask(context, updated.taskId, task => ({
      ...task,
      subtasks: Array.isArray(task.subtasks) ? update(task.subtasks) : [],
    }));
    patchPanel(updated.taskId, update);
    patchOpenTask(context, updated.taskId, task => ({
      ...task,
      subtasks: task.subtasks ? update(task.subtasks) : task.subtasks,
    }));
  };

  const onDeleted = (raw: unknown) => {
    refreshSummary();
    const subtaskId = int(raw, 'Id', 'id', 'SubTaskId', 'subTaskId', 'subtaskId');
    const taskId = int(raw, 'TaskId', 'taskId');
    if (!subtaskId || !taskId) return;
    const remove = (subtasks: SubTask[]) => subtasks.filter(subtask => Number(subtask.id) !== subtaskId);
    const removeFromTask = (task: Task): Task => ({ ...task, subtasks: remove(task.subtasks || []) });
    patchBoardTask(context, taskId, removeFromTask);
    patchPanel(taskId, remove);
    patchOpenTask(context, taskId, removeFromTask);
  };

  return {
    TaskSubTaskCreated: guarded('handleSubTaskCreated', onCreated),
    TaskSubTaskUpdated: guarded('handleSubTaskUpdated', onUpdated),
    TaskSubTaskDeleted: guarded('handleSubTaskDeleted', onDeleted),
  };
}

export function createFileHandlers(context: TaskRealtimeContext): RealtimeHandlers {
  const { selectedTaskRef, setCdnFiles, setTasks, refreshSummary } = context;

  const onUploaded = (raw: unknown) => {
    refreshSummary();
    const file = parseCdnFile(raw);
    if (!Number.isSafeInteger(file.id) || file.id <= 0 || file.module !== 'tasks') return;
    const taskId = selectedTaskRef.current?.id;
    if (taskId === undefined || taskId !== file.entityId) return;
    setCdnFiles(current => upsertCdnFile(Array.isArray(current) ? current : [], file));
    const attachment = toTaskAttachment(file);
    const attach = (task: Task): Task => ({
      ...task,
      attachments: mergeTaskAttachmentsUnique(task.attachments || [], [attachment]),
    });
    patchBoardTask(context, taskId, attach);
    patchOpenTask(context, taskId, attach);
  };

  const onDeleted = (raw: unknown) => {
    refreshSummary();
    const fileId = int(raw, 'id', 'Id', 'fileId', 'FileId');
    if (!fileId || text(raw, ['module', 'Module']) !== 'tasks') return;
    const detach = (task: Task): Task => ({
      ...task,
      attachments: (task.attachments || []).filter(attachment => Number(attachment.id) !== fileId),
    });
    setCdnFiles(current => (Array.isArray(current) ? current.filter(file => Number(file.id) !== fileId) : []));
    setTasks(current => current.map(detach));
    patchOpenTask(context, int(raw, 'entityId', 'EntityId'), detach);
  };

  return {
    CdnFileUploaded: guarded('handleCdnFileUploaded', onUploaded),
    CdnFileDeleted: guarded('handleCdnFileDeleted', onDeleted),
  };
}

export function createColumnHandlers(context: TaskRealtimeContext): RealtimeHandlers {
  const { currentProductId, setColumns, setTasks, setSelectedTask, setEditingTask, addNotification, t } = context;
  const changeColumns = (change: (columns: ProductColumn[]) => ProductColumn[]) =>
    setColumns(current => (Array.isArray(current) ? change(current) : current));

  const onUpdated = (raw: unknown) => {
    const column = parseProductColumn(raw, currentProductId);
    if (!column.id || column.productId !== currentProductId) return;
    changeColumns(columns => upsertColumn(columns, column));
    addNotification(t('common.columnUpdated'), 'info', SHORT_NOTICE_MS);
  };

  const onReordered = (raw: unknown) => {
    const orders = parseColumnOrders(raw);
    if (orders.size === 0) return;
    changeColumns(columns => reorderColumns(columns, orders));
    addNotification(t('common.columnsReordered'), 'info', REORDER_NOTICE_MS);
  };

  const onDeleted = (raw: unknown) => {
    if (Number(field(raw, 'ProductId', 'productId') ?? currentProductId) !== currentProductId) return;
    const { sourceColumnId, destinationColumnId, movedTaskIds } = parseColumnDeleted(raw);
    if (!sourceColumnId) return;
    changeColumns(columns => columns.filter(column => column.id !== sourceColumnId));

    if (destinationColumnId !== null) {
      const follow = <Shown extends Task | null>(task: Shown): Shown =>
        task && movedTaskIds.has(Number(task.id)) ? { ...task, productColumnId: destinationColumnId } : task;
      setTasks(current => current.map(follow));
      setSelectedTask(follow);
      setEditingTask(follow);
    }
    addNotification(t('common.columnDeleted'), 'info', SHORT_NOTICE_MS);
  };

  return {
    ProductColumnUpdated: guarded('handleProductColumnUpdated', onUpdated),
    ProductColumnsReordered: guarded('handleProductColumnsReordered', onReordered),
    ProductColumnDeleted: guarded('handleProductColumnDeleted', onDeleted),
  };
}
