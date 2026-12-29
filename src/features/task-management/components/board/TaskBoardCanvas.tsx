import React from 'react';
import EnterpriseState from '@/components/feedback/EnterpriseState';
import { translate } from '@/i18n';
import { PHONE_QUERY, useMediaQuery } from '../../hooks/useMediaQuery';
import type { ColumnLoadState } from '../../hooks/useProductColumns';
import type { ProductColumn, Task } from '../../types';
import { columnAccentColor } from '../../utils/taskDisplay';
import { ColumnsLoadNotice } from './ColumnsLoadNotice';
import { TaskBoardAddColumnCard } from './TaskBoardAddColumnCard';
import { TaskBoardColumns, type TaskBoardColumnsProps } from './TaskBoardColumns';

const MAX_COLUMNS = 10;
/** Width of the gap between columns, matching the board's rail gap. */
const COLUMN_GAP = 12;

export type TaskBoardCanvasProps = TaskBoardColumnsProps & {
  columnLoadState: ColumnLoadState;
  retryColumns: () => void;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  boardRailGapClass: string;
  boardUtilityColumnWidth: number;
  setShowAddColumnModal: React.Dispatch<React.SetStateAction<boolean>>;
};

/** The column picked on a phone; owned by the parent so it survives switching to another view. */
type PhoneColumnState = {
  phoneColumnId: number | null;
  onSelectPhoneColumn: (columnId: number) => void;
};

/** The scrollable board: its columns, the phone column picker and the "add column" rail. */
export function TaskBoardCanvas({
  columnLoadState,
  retryColumns,
  scrollContainerRef,
  boardRailGapClass,
  boardUtilityColumnWidth,
  setShowAddColumnModal,
  phoneColumnId,
  onSelectPhoneColumn,
  onClearFilters,
  ...board
}: TaskBoardCanvasProps & PhoneColumnState & { onClearFilters: () => void }) {
  const { columns, tasksByColumn, isColumnDone, draggedTask, locale, theme, t } = board;
  const phone = useMediaQuery(PHONE_QUERY);
  const ready = columnLoadState === 'ready';
  const hasTasks = (column: ProductColumn) => (tasksByColumn[column.id] || []).length > 0;
  // Phones show one column at a time, picked from a row of column chips above the list.
  const phoneColumn =
    phone && ready && columns.length > 0
      ? (columns.find(column => column.id === phoneColumnId) ??
        columns.find(column => !isColumnDone(column) && hasTasks(column)) ??
        columns[0])
      : null;

  const renderBoard = () => {
    if (!ready) return <ColumnsLoadNotice state={columnLoadState} t={t} onRetry={retryColumns} />;
    if (columns.length === 0) return <EnterpriseState variant="empty" title={t('taskManagement.columnsEmpty')} />;
    return <TaskBoardColumns {...board} onlyColumnId={phoneColumn?.id} onClearFilters={onClearFilters} />;
  };

  return (
    <>
      {phoneColumn && (
        <PhoneColumnPicker
          columns={columns}
          tasksByColumn={tasksByColumn}
          locale={locale}
          selectedColumnId={phoneColumn.id}
          onSelect={onSelectPhoneColumn}
        />
      )}
      <div
        className={`enterprise-task-board-scroller ${phoneColumn ? 'task-board-phone ' : ''}relative z-0 flex-1 overflow-x-auto overflow-y-hidden overscroll-x-contain px-3 pb-4 pt-3 scroll-smooth sm:px-5 sm:pt-4 ${
          theme === 'dark' ? 'bg-slate-950/35' : 'bg-slate-50/65'
        }`}
        ref={scrollContainerRef}
        data-task-board-scroll
        role="region"
        aria-label={translate(locale, 'taskWorkspace.board')}
        tabIndex={0}
        style={{
          scrollSnapType: draggedTask ? 'none' : 'x proximity',
          scrollBehavior: draggedTask ? 'auto' : undefined,
          // Read by .enterprise-task-board-column in CSS: columns share the scroller's own width, so they fit
          // whatever the sidebar or window does, without waiting for a JS measurement.
          ['--board-col-count' as string]: Math.max(1, columns.length),
          ['--board-col-reserve' as string]: `${boardUtilityColumnWidth + COLUMN_GAP * Math.max(0, columns.length - 1) + 2 * COLUMN_GAP}px`,
        }}
      >
        <div className={`flex min-w-max items-start pb-3 ${boardRailGapClass}`}>
          {renderBoard()}

          {ready && !phoneColumn && (
            <TaskBoardAddColumnCard
              width={boardUtilityColumnWidth}
              locale={locale}
              t={t}
              disabled={columns.length >= MAX_COLUMNS}
              onClick={() => setShowAddColumnModal(true)}
            />
          )}
        </div>
      </div>
    </>
  );
}

function PhoneColumnPicker({
  columns,
  tasksByColumn,
  locale,
  selectedColumnId,
  onSelect,
}: {
  columns: ProductColumn[];
  tasksByColumn: Record<number, Task[]>;
  locale: string;
  selectedColumnId: number;
  onSelect: (columnId: number) => void;
}) {
  return (
    <nav className="task-board-phone-columns" aria-label={translate(locale, 'taskWorkspace.boardColumns')}>
      {columns.map(column => (
        <button
          key={column.id}
          type="button"
          aria-current={column.id === selectedColumnId ? 'true' : undefined}
          onClick={() => onSelect(column.id)}
        >
          <span
            aria-hidden="true"
            className="task-board-phone-dot"
            style={{ background: columnAccentColor(column.color) }}
          />
          {column.columnLabel}
          <span className="task-board-phone-count">{(tasksByColumn[column.id] || []).length}</span>
        </button>
      ))}
    </nav>
  );
}
