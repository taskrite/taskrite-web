import { useEffect, useRef, type MutableRefObject } from 'react';
import { field } from '@/lib/api/payload';
import {
  acquireProductGroup,
  waitForProductGroup,
  type RealtimeConnection,
} from '@/lib/realtime/productGroupSubscription';
import type { SprintItem } from '../api/taskData';
import type { CdnFile, ProductColumn, SubTask, Task } from '../types';
import {
  createColumnHandlers,
  createCommentHandlers,
  createFileHandlers,
  createSubTaskHandlers,
  createTaskHandlers,
  type RealtimeHandlers,
  type RealtimeNotify,
} from './lib/taskRealtimeHandlers';
import type { StateSetter } from './lib/workspaceTypes';

/** Events arrive in bursts; one request answers the whole burst. */
const REFRESH_DELAY_MS = 150;

type TaskRealtimeSyncOptions = {
  connection: RealtimeConnection | null;
  isConnected?: boolean;
  taskRevisionRequired?: boolean;
  deletedTaskIdsRef?: MutableRefObject<Set<number>>;
  currentProductId: number | null | undefined;
  currentSprint: SprintItem | null | undefined;
  addNotification: RealtimeNotify;
  t: (key: string) => string;
  selectedTaskRef: MutableRefObject<Task | null>;
  setTasks: StateSetter<Task[]>;
  setSelectedTask: StateSetter<Task | null>;
  setShowTaskDetail: StateSetter<boolean>;
  setEditingTask: StateSetter<Task | null>;
  setSubtasks: StateSetter<SubTask[]>;
  setCdnFiles: StateSetter<CdnFile[]>;
  setColumns: StateSetter<ProductColumn[]>;
  onSummaryChanged?: () => void;
  onRealtimeRecovered?: () => void | Promise<void>;
};

/** Joins the product's hub group and applies its task, comment, subtask, file and column events to the workspace. */
export function useTaskRealtimeSync(options: TaskRealtimeSyncOptions) {
  const {
    connection,
    isConnected = true,
    currentProductId,
    taskRevisionRequired = false,
    currentSprint,
    addNotification,
    t,
    selectedTaskRef,
    setTasks,
    setSelectedTask,
    setShowTaskDetail,
    setEditingTask,
    setSubtasks,
    setCdnFiles,
    setColumns,
    onRealtimeRecovered,
    deletedTaskIdsRef,
  } = options;

  const tombstones = useRef(new Set<number>());
  const latestVersions = useRef(new Map<number, string>());
  const tombstoneScope = useRef({ connection, currentProductId });
  if (
    tombstoneScope.current.connection !== connection ||
    tombstoneScope.current.currentProductId !== currentProductId
  ) {
    tombstones.current.clear();
    latestVersions.current.clear();
    tombstoneScope.current = { connection, currentProductId };
  }

  useEffect(() => {
    if (!connection || !isConnected || !currentProductId) return;
    const productId = Number(currentProductId);

    // Every event restarts this wait, so the summary is read once the burst is over.
    let summaryRefresh: ReturnType<typeof setTimeout> | undefined;
    const refreshSummary = () => {
      if (!options.onSummaryChanged) return;
      if (summaryRefresh) clearTimeout(summaryRefresh);
      summaryRefresh = setTimeout(() => options.onSummaryChanged?.(), REFRESH_DELAY_MS);
    };
    const releaseProductGroup = acquireProductGroup(connection, productId);

    let recoveryTimer: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;
    const recoverRevision = () => {
      if (recoveryTimer) return;
      recoveryTimer = setTimeout(() => {
        recoveryTimer = undefined;
        if (!disposed) void Promise.resolve(onRealtimeRecovered?.()).catch(() => {});
      }, REFRESH_DELAY_MS);
    };
    const handleSprintLifecycle = (raw: unknown) => {
      if (Number(field(raw, 'productId', 'ProductId')) !== productId) return;
      void Promise.resolve(onRealtimeRecovered?.()).catch(err => {
        console.error('Sprint realtime refresh failed', err);
      });
    };

    const context = {
      currentProductId: productId,
      currentSprint,
      taskRevisionRequired,
      tombstones: tombstones.current,
      latestVersions: latestVersions.current,
      deletedTaskIdsRef,
      selectedTaskRef,
      setTasks,
      setSelectedTask,
      setShowTaskDetail,
      setEditingTask,
      setSubtasks,
      setCdnFiles,
      setColumns,
      addNotification,
      t,
      recoverRevision,
      refreshSummary,
    };
    const handlers: RealtimeHandlers = {
      ...createTaskHandlers(context),
      SprintCreated: handleSprintLifecycle,
      SprintActivated: handleSprintLifecycle,
      SprintCompleted: handleSprintLifecycle,
      ...createCommentHandlers(context),
      ...createSubTaskHandlers(context),
      ...createFileHandlers(context),
      ...createColumnHandlers(context),
    };
    const subscriptions = Object.entries(handlers);
    subscriptions.forEach(([event, handler]) => connection.on(event, handler));

    void waitForProductGroup(connection, productId)
      .then(() => {
        if (!disposed) return onRealtimeRecovered?.();
      })
      .catch(err => {
        console.error('Realtime recovery refresh failed', err);
      });

    return () => {
      disposed = true;
      if (recoveryTimer) clearTimeout(recoveryTimer);
      if (summaryRefresh) clearTimeout(summaryRefresh);
      try {
        subscriptions.forEach(([event, handler]) => connection.off(event, handler));
        releaseProductGroup();
      } catch {
        // The connection may already be closed.
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- options.onSummaryChanged is read when a summary event fires; re-subscribing every hub handler per options object is what this avoids
  }, [
    taskRevisionRequired,
    connection,
    isConnected,
    currentProductId,
    currentSprint,
    addNotification,
    t,
    selectedTaskRef,
    setCdnFiles,
    setColumns,
    setEditingTask,
    setSelectedTask,
    setShowTaskDetail,
    setSubtasks,
    setTasks,
    onRealtimeRecovered,
    deletedTaskIdsRef,
  ]);
}
