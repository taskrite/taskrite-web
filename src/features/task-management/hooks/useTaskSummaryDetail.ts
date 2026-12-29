import { translateFor } from '@/i18n';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAsyncScope } from '@/hooks/useAsyncScope';
import { getTaskDetail } from '../api/taskApi';
import { TaskApiError } from '../api/apiResult';
import { isStaleTaskRealtimeUpdate } from '../utils/realtime/taskManagementStateUtils';
import type { Task } from '../types';
import { toWorkspaceTask } from './lib/workspaceTask';

export const TASK_DETAIL_TIMEOUT_MS = 15_000;

export function useTaskSummaryDetail({
  open,
  task,
  productId,
  scopeKey,
  locale,
  onResolved,
  onUnavailable,
  isDeleted,
}: {
  open: boolean;
  task: Task | null;
  productId: number | null;
  scopeKey: string;
  locale: string;
  onResolved: (task: Task) => void;
  onUnavailable: (error: TaskApiError, id: number) => void;
  isDeleted: (id: number) => boolean;
}) {
  const scope = useAsyncScope(scopeKey);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);
  const [settled, setSettled] = useState<{ id: number; generation: number }>();
  const latest = useRef({ task, onResolved, onUnavailable, isDeleted });
  useLayoutEffect(() => {
    latest.current = { task, onResolved, onUnavailable, isDeleted };
  });
  const id = task?.id,
    summaryOnly = task?.summaryOnly;

  useEffect(() => {
    if (!open || !summaryOnly || !id || !productId) return;
    let disposed = false,
      timedOut = false;
    const requestGeneration = ++generation.current;
    const controller = new AbortController();
    const ownsScope = scope.capture();
    const current = () =>
      !disposed &&
      ownsScope() &&
      latest.current.task?.id === id &&
      latest.current.task.summaryOnly &&
      !latest.current.isDeleted(id);
    setError(null);
    const load = async (): Promise<Task | null> => {
      // A summary may advance during a fetch. Retry once rather than leaving a rejected snapshot spinning.
      for (let request = 0; request < 2; request++) {
        const detail = await getTaskDetail(id, { signal: controller.signal });
        if (timedOut || !current()) return null;
        if (detail.id !== id || Number(detail.productId) !== productId) throw new Error('Invalid task detail scope');
        const canonical: Task = { ...toWorkspaceTask(detail), summaryOnly: false };
        if (!isStaleTaskRealtimeUpdate(canonical, latest.current.task)) return canonical;
      }
      throw new Error('Task detail is behind the current summary');
    };
    let timer: number;
    const deadline = new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
        reject(new Error('Task detail timeout'));
      }, TASK_DETAIL_TIMEOUT_MS);
    });
    void Promise.race([load(), deadline])
      .then(detail => {
        if (detail && current()) {
          latest.current.onResolved(detail);
          setSettled({ id, generation: requestGeneration });
        }
      })
      .catch(failure => {
        if (!current()) return;
        if (failure instanceof TaskApiError && [401, 403, 404, 410].includes(failure.status))
          latest.current.onUnavailable(failure, id);
        else
          setError(
            timedOut
              ? translateFor(locale.startsWith('tr'), 'ui.useTaskSummaryDetail.taskDetailTookToo')
              : translateFor(locale.startsWith('tr'), 'ui.useTaskSummaryDetail.taskDetailCouldNot'),
          );
      })
      .finally(() => window.clearTimeout(timer));
    return () => {
      disposed = true;
      // eslint-disable-next-line react-hooks/exhaustive-deps -- request counter / live collection, not a DOM ref: cleanup must act on the current value
      generation.current++;
      window.clearTimeout(timer);
      controller.abort();
    };
    // Revision changes are read from latest; they must not continuously cancel the in-flight fetch.
  }, [open, summaryOnly, id, productId, scope, attempt, locale]);

  // A newer queued summary can win the parent's revision merge after our response check.
  // In that case expose Retry instead of silently keeping the loading placeholder forever.
  useEffect(() => {
    if (open && task?.summaryOnly && task.id === settled?.id && settled.generation === generation.current) {
      setError(translateFor(locale.startsWith('tr'), 'ui.useTaskSummaryDetail.taskChangedRetryLoad'));
    }
  }, [open, task, settled, locale]);

  return { error, retry: () => setAttempt(value => value + 1) };
}
