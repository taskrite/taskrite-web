import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';
import type { SectionTaskState } from '../../hooks/useBacklogTaskState';
import { createSprintText } from '../../utils/backlogText';
import { SELECT_FOCUS_RING } from '../controlStyles';

const PAGE_SIZES = [20, 50, 100];

export function SectionTaskPager({ sectionTasks }: { sectionTasks: SectionTaskState }) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const { page, setPage, pageSize, setPageSize, totalCount, totalPages } = sectionTasks;
  const stepClass = `rounded-lg border px-3 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${workspace.buttonSecondary}`;
  return (
    <div className="flex flex-col gap-3 border-t px-4 py-3 sm:flex-row sm:items-center sm:justify-between border-slate-200/90 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-950/60">
      <div className={`text-xs ${workspace.textSecondary}`}>
        {translate(locale, 'auto.taskBacklog_pagination', {
          start: totalCount === 0 ? 0 : (page - 1) * pageSize + 1,
          end: Math.min(page * pageSize, totalCount),
          total: totalCount,
        })}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={createSprintText(locale)('pageSize')}
          value={pageSize}
          onChange={event => {
            setPageSize(Number(event.target.value));
            setPage(1);
          }}
          className={`rounded-lg border px-3 py-1.5 text-xs ${SELECT_FOCUS_RING} ${workspace.inputSoft}`}
        >
          {PAGE_SIZES.map(size => (
            <option key={size} value={size}>
              {size} / {translate(locale, 'ui.taskBacklogList.page')}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setPage(current => Math.max(1, current - 1))}
          disabled={page <= 1}
          className={stepClass}
        >
          {translate(locale, 'ui.taskBacklogList.previous')}
        </button>
        <span className={`text-xs font-semibold ${workspace.textSecondary}`}>
          {page} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => setPage(current => Math.min(totalPages, current + 1))}
          disabled={page >= totalPages}
          className={stepClass}
        >
          {translate(locale, 'ui.taskBacklogList.next')}
        </button>
      </div>
    </div>
  );
}
