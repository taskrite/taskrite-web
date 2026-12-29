import React from 'react';
import { SUPPORT_QUEUE_PAGE_SIZE } from '../constants';

type Options = {
  page: number;
  setPage: (page: number) => void;
  /** Rows on the current page, used when the server does not report a total. */
  rowCount: number;
  totalCount: number;
  totalCountKnown: boolean;
  /** False while the queue is loading or failed, when its totals say nothing about the requested page. */
  settled: boolean;
};

export function useQueuePagination({ page, setPage, rowCount, totalCount, totalCountKnown, settled }: Options) {
  const totalPages = Math.max(1, Math.ceil((totalCount || 0) / SUPPORT_QUEUE_PAGE_SIZE));
  const canGoNext = totalCountKnown ? page < totalPages : rowCount >= SUPPORT_QUEUE_PAGE_SIZE;

  // Ensure current page never exceeds total pages reported by server
  React.useEffect(() => {
    if (settled && totalCountKnown && page > totalPages) setPage(totalPages);
  }, [totalPages, page, settled, setPage, totalCountKnown]);

  return { totalPages, canGoNext };
}
