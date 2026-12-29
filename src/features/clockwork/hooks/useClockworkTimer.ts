import React from 'react';
import { APP_NAME } from '@/app/routes/routeConfig';
import { useTaskTimer } from '@/features/task-management/utils/taskTimer';
import type { RunningTimerState, Translate } from '../types';
import { formatElapsedTimer, getTodayLocalDate } from '../utils/dateTime';

/** The same timer as the task detail's: one per person, started here without a task or there on a task. */
export function useClockworkTimer(userId: number | undefined, t: Translate) {
  const { timer, now, start, stop } = useTaskTimer(userId);
  const running = React.useMemo<RunningTimerState | null>(
    () =>
      timer && {
        startedAt: timer.startedAt,
        date: getTodayLocalDate(new Date(timer.startedAt)),
        title: timer.title || undefined,
      },
    [timer],
  );

  React.useEffect(() => {
    // The route title manager owns the tab title; only prefix it with the elapsed time while a timer runs and
    // restore the route title (never a title captured from the previous page) when it stops.
    if (!running) return;
    const pageTitle = `${t('sidebar.clockwork')} | ${APP_NAME}`;
    document.title = `${formatElapsedTimer(running.startedAt, now)} · ${pageTitle}`;
    return () => {
      document.title = pageTitle;
    };
  }, [now, running, t]);

  return { running, now, start, stop };
}
