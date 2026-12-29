import React from 'react';
import ChevronLeftOutlinedIcon from '@/components/icons/material/ChevronLeftOutlined';
import ChevronRightOutlinedIcon from '@/components/icons/material/ChevronRightOutlined';
import { SUPPORT_QUEUE_PAGE_SIZE } from '../../constants';

const BUTTON_CLASS =
  'inline-flex min-w-0 items-center gap-1 rounded-md border px-2.5 py-1.5 font-medium transition disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:opacity-40 border-slate-200 hover:bg-blue-50 dark:border-slate-700 dark:hover:bg-slate-800';

type Props = {
  page: number;
  setPage: React.Dispatch<React.SetStateAction<number>>;
  totalPages: number;
  totalCount: number;
  totalCountKnown: boolean;
  canGoNext: boolean;
  loading: boolean;
  /** While a page loads the buttons ignore clicks but stay enabled, so keyboard focus is not lost. */
  keepFocusable: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
};

export default function SupportQueuePagination({
  page,
  setPage,
  totalPages,
  totalCount,
  totalCountKnown,
  canGoNext,
  loading,
  keepFocusable,
  t,
}: Props) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t px-3 py-2.5 text-xs border-tr-border text-tr-text-tertiary">
      <span aria-live={loading ? 'off' : 'polite'}>
        {!loading && totalCountKnown
          ? t('supportTickets.pagination.range', {
              start: (page - 1) * SUPPORT_QUEUE_PAGE_SIZE + 1,
              end: Math.min(page * SUPPORT_QUEUE_PAGE_SIZE, totalCount),
              total: totalCount,
            })
          : t('supportTickets.pagination.page', { page })}
      </span>
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        <button
          type="button"
          onClick={() => {
            if (!loading) setPage(current => Math.max(1, current - 1));
          }}
          disabled={!keepFocusable && (loading || page === 1)}
          aria-disabled={keepFocusable || undefined}
          className={BUTTON_CLASS}
          aria-label={t('supportTickets.pagination.previous')}
        >
          <ChevronLeftOutlinedIcon className="text-[16px]" />
          <span>{t('supportTickets.pagination.previous')}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (!loading) setPage(current => (totalCountKnown ? Math.min(totalPages, current + 1) : current + 1));
          }}
          disabled={!keepFocusable && (loading || !canGoNext)}
          aria-disabled={keepFocusable || undefined}
          className={BUTTON_CLASS}
          aria-label={t('supportTickets.pagination.next')}
        >
          <span>{t('supportTickets.pagination.next')}</span>
          <ChevronRightOutlinedIcon className="text-[16px]" />
        </button>
      </div>
    </div>
  );
}
