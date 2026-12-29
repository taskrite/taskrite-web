import { translate } from '@/i18n';

type AddColumnCardProps = {
  width: number;
  locale: string;
  t: (key: string) => string;
  onClick: () => void;
  disabled?: boolean;
};

export function TaskBoardAddColumnCard({ width, locale, t, onClick, disabled = false }: AddColumnCardProps) {
  const label = disabled ? t('taskManagement.columnLimitReached') : translate(locale, 'taskWorkspace.addColumnRail');

  // A slim rail at the end of the board: a full-width card here pushed the fourth column off screen at common widths.
  return (
    <div className="flex-shrink-0 scroll-ml-3 snap-start sm:scroll-ml-5" style={{ width: `${width}px` }}>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        title={label}
        className="task-add-column-rail"
      >
        <svg
          aria-hidden="true"
          width="16"
          height="16"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
        <span aria-hidden="true">{translate(locale, 'taskWorkspace.addColumnRail')}</span>
      </button>
    </div>
  );
}
