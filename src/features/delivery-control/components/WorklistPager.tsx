import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { PagedItems } from '../api/deliveryControlApi';

const PAGE_SIZES = [10, 20, 50];

export function WorklistPager({
  data: { pageNumber, pageSize, totalCount, totalPages },
  onPage,
  onSize,
}: {
  data: PagedItems;
  onPage: (page: number) => void;
  onSize: (size: number) => void;
}) {
  const { t } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  if (!totalCount) return null;
  const start = (pageNumber - 1) * pageSize + 1;
  const end = Math.min(pageNumber * pageSize, totalCount);
  const stepClass = `rounded-md border px-2.5 py-1.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${workspace.buttonSecondary}`;

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-xs ${workspace.border} ${workspace.textSecondary}`}
    >
      <div className="tabular-nums">
        {start}-{end} / {totalCount}
      </div>
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-1.5">
          <span>{t('deliveryWorkspace.pageSize')}</span>
          <select
            value={pageSize}
            onChange={event => onSize(Number(event.target.value))}
            className={`rounded-md border px-2 py-1 text-xs ${workspace.inputSoft}`}
          >
            {PAGE_SIZES.map(size => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          aria-label={t('deliveryWorkspace.previousPage')}
          disabled={pageNumber <= 1}
          onClick={() => onPage(pageNumber - 1)}
          className={stepClass}
        >
          {'<'}
        </button>
        <span className="min-w-12 text-center tabular-nums">
          {pageNumber}/{totalPages}
        </span>
        <button
          type="button"
          aria-label={t('deliveryWorkspace.nextPage')}
          disabled={pageNumber >= totalPages}
          onClick={() => onPage(pageNumber + 1)}
          className={stepClass}
        >
          {'>'}
        </button>
      </div>
    </div>
  );
}
