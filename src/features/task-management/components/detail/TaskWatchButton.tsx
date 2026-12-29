import React from 'react';
import { translateFor } from '@/i18n';
import { getTaskWatchers, setTaskWatching, type TaskWatchers } from '../../api/taskWatchersApi';

/**
 * Follow / unfollow a task. Watchers get a notification when someone else comments on the task or moves it to
 * another column. Hidden while loading, on a load error and when the backend has not enabled watching yet.
 */
export default function TaskWatchButton({ taskId, locale }: { taskId: number; locale: string }) {
  const tr = locale.startsWith('tr');
  const [state, setState] = React.useState<TaskWatchers | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    const controller = new AbortController();
    setState(null);
    setFailed(false);
    getTaskWatchers(taskId, controller.signal)
      .then(setState)
      .catch(() => {
        /* hidden: watching is optional */
      });
    return () => controller.abort();
  }, [taskId]);

  if (!state?.available) return null;
  const toggle = async () => {
    setBusy(true);
    setFailed(false);
    try {
      setState(await setTaskWatching(taskId, !state.isWatching));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  const label = translateFor(tr, state.isWatching ? 'ui.taskWatch.unwatch' : 'ui.taskWatch.watch');
  const names = state.watchers.map(watcher => watcher.name).join(', ');
  const title = [
    label,
    state.watchers.length
      ? translateFor(tr, 'ui.taskWatch.watchedBy', { names })
      : translateFor(tr, 'ui.taskWatch.nobody'),
    translateFor(tr, 'ui.taskWatch.hint'),
  ].join('\n');
  return (
    <>
      <button
        type="button"
        className="task-quiet-button"
        aria-pressed={state.isWatching}
        disabled={busy}
        onClick={() => void toggle()}
        title={title}
        aria-label={label}
      >
        <span aria-hidden="true">{state.isWatching ? '●' : '○'}</span>
        <span className="hidden sm:inline">
          {translateFor(tr, state.isWatching ? 'ui.taskWatch.watchingShort' : 'ui.taskWatch.watchShort')}
        </span>
        {state.watchers.length > 0 && (
          <span className="text-[11px] text-slate-500 dark:text-slate-400" aria-hidden="true">
            {state.watchers.length}
          </span>
        )}
      </button>
      {failed && (
        <span role="alert" className="sr-only">
          {translateFor(tr, 'ui.taskWatch.failed')}
        </span>
      )}
    </>
  );
}
