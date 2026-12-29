import { translate } from '@/i18n';
import React from 'react';

/**
 * Board empty state when the product has no active sprint: the board only shows sprint work,
 * so explain where the tasks are and offer the next step instead of four empty columns.
 */
export function NoActiveSprintNotice({
  locale,
  onOpenBacklog,
  onCreateTask,
}: {
  locale: string;
  onOpenBacklog: () => void;
  onCreateTask: () => void;
}) {
  const _tr = locale.startsWith('tr');
  return (
    <section
      role="status"
      aria-labelledby="no-active-sprint-title"
      className="my-3 flex flex-wrap items-center justify-between gap-3 rounded-tr-card border border-tr-border bg-tr-surface px-4 py-3 shadow-tr-card"
    >
      <div className="min-w-0">
        <h2 id="no-active-sprint-title" className="text-sm font-semibold text-tr-text-primary">
          {translate(locale, 'ui.noActiveSprintNotice.noActiveSprint')}
        </h2>
        <p className="mt-0.5 text-sm text-tr-text-secondary">
          {translate(locale, 'ui.noActiveSprintNotice.boardShowsActiveSprint')}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <button
          type="button"
          onClick={onCreateTask}
          className="rounded-tr-control border border-tr-border px-3 py-1.5 text-sm font-medium text-tr-text-primary hover:bg-tr-surface-hover"
        >
          {translate(locale, 'ui.noActiveSprintNotice.addBacklog')}
        </button>
        <button
          type="button"
          onClick={onOpenBacklog}
          className="rounded-tr-control bg-tr-accent px-3 py-1.5 text-sm font-semibold text-white hover:bg-tr-accent-hover"
        >
          {translate(locale, 'ui.noActiveSprintNotice.planSprint')}
        </button>
      </div>
    </section>
  );
}
