import { getT, type Locale } from '@/i18n';

export const PAGE_SIZES = [25, 50, 100] as const;

type TaskListPagerProps = {
  locale: Locale;
  grouped: boolean;
  /** Position of the first and last shown task and the number of listed tasks. */
  from: number;
  to: number;
  total: number;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  isFirst: boolean;
  isLast: boolean;
  onPrevious: () => void;
  onNext: () => void;
};

export function TaskListPager({
  locale,
  grouped,
  from,
  to,
  total,
  pageSize,
  onPageSizeChange,
  isFirst,
  isLast,
  onPrevious,
  onNext,
}: TaskListPagerProps) {
  const t = getT(locale);
  return (
    <footer className="task-list-footer">
      <span>{grouped ? t('taskWorkspace.listPaging.groupHint') : null}</span>
      <div className="task-list-pager">
        <label>
          {t('taskWorkspace.listPaging.perPage')}
          <select value={pageSize} onChange={event => onPageSizeChange(Number(event.target.value))}>
            {PAGE_SIZES.map(size => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </label>
        <span role="status" className="tabular-nums">
          {t('taskWorkspace.listPaging.range', {
            from,
            to,
            total,
          })}
        </span>
        <button
          type="button"
          className="task-list-page-button"
          aria-label={t('taskWorkspace.listPaging.previous')}
          disabled={isFirst}
          onClick={onPrevious}
        >
          ‹
        </button>
        <button
          type="button"
          className="task-list-page-button"
          aria-label={t('taskWorkspace.listPaging.next')}
          disabled={isLast}
          onClick={onNext}
        >
          ›
        </button>
      </div>
    </footer>
  );
}
