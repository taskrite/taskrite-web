import React from 'react';

/**
 * One running timer per person (you work on one thing at a time), kept in localStorage so it survives a
 * reload and is shared by every open tab. The task detail and the Time Tracking page read and write the
 * same timer: one started on a task carries the task, one started from Time Tracking has no task
 * (taskId null). Stopping it does not save anything by itself: it returns the times for the normal
 * time-entry form, where the person picks the category and confirms.
 */
export type TaskTimerState = { taskId: number | null; productId?: number | null; title: string; startedAt: string };
export type TimerEntrySeed = { task: string; taskId: number | null; date: string; startTime: string; endTime: string };

export const taskTimerStorageKey = (userId: number | string) => `task-timer:${userId}`;
/** Time Tracking's own timer before the two were merged, one per product. */
const LEGACY_TIMER_PREFIX = 'clockwork-running-timer:';

export function readTaskTimer(raw: string | null): TaskTimerState | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw);
    const taskId = value?.taskId ?? null;
    if (
      (taskId !== null && (!Number.isInteger(taskId) || taskId <= 0)) ||
      typeof value?.startedAt !== 'string' ||
      !Number.isFinite(Date.parse(value.startedAt))
    )
      return null;
    return {
      taskId,
      productId: Number.isInteger(value.productId) ? value.productId : null,
      title: String(value.title ?? ''),
      startedAt: value.startedAt,
    };
  } catch {
    return null;
  }
}

/**
 * Moves a timer left running by the old Time Tracking page (key clockwork-running-timer:{product}:{user})
 * into the shared timer, unless one is already running, and removes the old keys.
 */
export function adoptLegacyTimer(store: Storage, userId: number | string): TaskTimerState | null {
  const suffix = `:${userId}`;
  const legacyKeys: string[] = [];
  for (let index = 0; index < store.length; index += 1) {
    const key = store.key(index);
    if (key?.startsWith(LEGACY_TIMER_PREFIX) && key.endsWith(suffix)) legacyKeys.push(key);
  }
  if (legacyKeys.length === 0) return null;
  const key = taskTimerStorageKey(userId);
  let adopted: TaskTimerState | null = null;
  if (!readTaskTimer(store.getItem(key))) {
    for (const legacyKey of legacyKeys) {
      const product = Number(legacyKey.slice(LEGACY_TIMER_PREFIX.length, legacyKey.length - suffix.length));
      let startedAt: unknown;
      try {
        startedAt = JSON.parse(store.getItem(legacyKey) ?? 'null')?.startedAt;
      } catch {
        startedAt = null;
      }
      const candidate = readTaskTimer(
        JSON.stringify({
          taskId: null,
          productId: Number.isInteger(product) && product > 0 ? product : null,
          title: '',
          startedAt,
        }),
      );
      if (candidate && (!adopted || Date.parse(candidate.startedAt) < Date.parse(adopted.startedAt)))
        adopted = candidate;
    }
    if (adopted) store.setItem(key, JSON.stringify(adopted));
  }
  legacyKeys.forEach(legacyKey => store.removeItem(legacyKey));
  return adopted;
}

const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const localTime = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

/** "1:02:05" or "12:05"; never negative. */
export function formatTimerElapsed(startedAt: string, now: number): string {
  const seconds = Math.max(0, Math.floor((now - Date.parse(startedAt)) / 1000));
  const h = Math.floor(seconds / 3600),
    m = Math.floor((seconds % 3600) / 60),
    s = seconds % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/**
 * Times for the entry form, in local time. An entry lives on one day: a timer left running past midnight
 * ends at 23:59 of its start day. At least one minute (except for a 23:59 start), so a quick stop still
 * gives a valid entry.
 */
export function timerEntrySeed(timer: TaskTimerState, now: Date): TimerEntrySeed {
  const start = new Date(timer.startedAt);
  let end = now.getTime() < start.getTime() ? new Date(start) : new Date(now);
  if (localDate(end) !== localDate(start)) {
    end = new Date(start);
    end.setHours(23, 59, 0, 0);
  }
  if (localTime(end) === localTime(start)) end = new Date(start.getTime() + 60_000);
  if (localDate(end) !== localDate(start)) {
    end = new Date(start);
    end.setHours(23, 59, 0, 0);
  }
  return {
    task: timer.title,
    taskId: timer.taskId,
    date: localDate(start),
    startTime: localTime(start),
    endTime: localTime(end),
  };
}

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function useTaskTimer(userId: number | null | undefined) {
  const key = userId ? taskTimerStorageKey(userId) : null;
  const [timer, setTimer] = React.useState<TaskTimerState | null>(() =>
    key ? readTaskTimer(storage()?.getItem(key) ?? null) : null,
  );
  const [now, setNow] = React.useState(() => Date.now());

  React.useEffect(() => {
    const store = storage();
    if (store && userId) adoptLegacyTimer(store, userId);
    setTimer(key ? readTaskTimer(store?.getItem(key) ?? null) : null);
    if (!key) return;
    const onStorage = (event: StorageEvent) => {
      if (event.key === key) setTimer(readTaskTimer(event.newValue));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key, userId]);

  React.useEffect(() => {
    if (!timer) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [timer]);

  /** Starts the timer on a task, or with no task (Time Tracking) when given only a product. */
  const start = React.useCallback(
    (task: { id: number; productId?: number | null; title: string } | null, productId?: number | null) => {
      if (!key) return;
      const next: TaskTimerState = task
        ? { taskId: task.id, productId: task.productId ?? null, title: task.title, startedAt: new Date().toISOString() }
        : { taskId: null, productId: productId ?? null, title: '', startedAt: new Date().toISOString() };
      storage()?.setItem(key, JSON.stringify(next));
      setTimer(next);
    },
    [key],
  );

  const stop = React.useCallback((): TimerEntrySeed | null => {
    if (!key || !timer) return null;
    storage()?.removeItem(key);
    setTimer(null);
    return timerEntrySeed(timer, new Date());
  }, [key, timer]);

  return { timer, now, start, stop };
}
