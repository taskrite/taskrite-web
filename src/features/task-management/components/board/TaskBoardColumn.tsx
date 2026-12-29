import React from 'react';
import { TaskBoardColumnBody, type TaskBoardColumnBodyProps } from './TaskBoardColumnBody';
import { TaskBoardColumnHeader, type TaskBoardColumnHeaderProps } from './TaskBoardColumnHeader';

export type TaskBoardColumnProps = Omit<TaskBoardColumnHeaderProps, 'isDragging' | 'statusLabel'> &
  Omit<TaskBoardColumnBodyProps, 'column' | 'theme' | 'locale' | 't'> & {
    width: number;
    /** Rendered under the cards, e.g. the inline quick-create field. */
    footer?: React.ReactNode;
    statusLabel: string;
    isColumnDragging: boolean;
    isColumnDragTarget: boolean;
    onColumnDragLeave: () => void;
  };

/** While columns are reordered: the dragged one fades, the one under the pointer gets a ring. */
function reorderClass(isDragged: boolean, isDropTarget: boolean): string {
  if (isDragged) return 'opacity-40 scale-95';
  return isDropTarget ? 'ring-2 ring-blue-500/35' : '';
}

export function TaskBoardColumn({
  width,
  footer,
  statusLabel,
  isColumnDragging,
  isColumnDragTarget,
  onColumnDragLeave,
  ...props
}: TaskBoardColumnProps) {
  return (
    <div
      className="enterprise-task-board-column relative flex-shrink-0 scroll-ml-3 snap-start transition-all duration-150 ease-out sm:scroll-ml-5"
      style={{ width: `${width}px` }}
      onDragLeave={event => {
        if (event.currentTarget === event.target) onColumnDragLeave();
      }}
    >
      {isColumnDragTarget && !isColumnDragging && (
        <div className="absolute -left-0.5 top-0 bottom-0 w-0.5 bg-blue-500 rounded-full z-50" />
      )}

      <div
        className={`enterprise-task-column-surface flex max-h-[calc(100vh-214px)] min-h-[8rem] flex-col overflow-hidden rounded-md border transition-all duration-200 ${reorderClass(isColumnDragging, isColumnDragTarget)} border-slate-200/85 bg-white/92 shadow-[0_18px_46px_-42px_rgba(15,23,42,0.32)] dark:border-slate-800/85 dark:bg-slate-950/35 dark:shadow-[0_18px_48px_-42px_rgba(0,0,0,0.85)]`}
      >
        <TaskBoardColumnHeader {...props} statusLabel={statusLabel} isDragging={isColumnDragging} />
        <TaskBoardColumnBody {...props} />
        {footer}
      </div>
    </div>
  );
}
