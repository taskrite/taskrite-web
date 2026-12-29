import React from 'react';
import { translate } from '@/i18n';
import type { ProductColumn } from '../../types';
import { wipState } from '../../utils/planning/taskPlanning';
import { columnAccentColor } from '../../utils/taskDisplay';

export type TaskBoardColumnHeaderProps = {
  column: ProductColumn;
  taskCount: number;
  totalTaskCount: number;
  isFiltered: boolean;
  storyPoints: number;
  isDragging: boolean;
  isMenuOpen: boolean;
  theme: string;
  locale: string;
  statusLabel: string;
  t: (key: string) => string;
  onDragStart: (event: React.DragEvent, columnId: number) => void;
  onDragOver: (event: React.DragEvent) => void;
  onDragEnter: (columnId: number) => void;
  onDrop: (event: React.DragEvent, columnId: number) => void;
  onToggleMenu: (columnId: number) => void;
  onRename: (column: ProductColumn) => void;
  onDelete: (column: ProductColumn) => void;
  /** Opens the WIP limit editor; absent when the user cannot change board columns. */
  onSetWipLimit?: (column: ProductColumn) => void;
};

export function TaskBoardColumnHeader({
  column,
  taskCount,
  totalTaskCount,
  isFiltered,
  storyPoints,
  isDragging,
  isMenuOpen,
  locale,
  statusLabel,
  onDragStart,
  onDragOver,
  onDragEnter,
  onDrop,
  onToggleMenu,
  onRename,
  onDelete,
  onSetWipLimit,
}: TaskBoardColumnHeaderProps) {
  const menuId = React.useId();
  const menuTrigger = React.useRef<HTMLButtonElement>(null);
  const someHidden = isFiltered && taskCount !== totalTaskCount;
  const visibleCount = someHidden ? `${taskCount}/${totalTaskCount}` : String(taskCount);
  const countLabel = translate(locale, someHidden ? 'taskWorkspace.totalColumnTasks' : 'taskWorkspace.columnTasks', {
    visible: taskCount,
    total: totalTaskCount,
    count: taskCount,
  });
  const wip = wipState(totalTaskCount, column.wipLimit);
  const wipLabel = wip
    ? translate(locale, wip.over ? 'taskPlanning.wipOver' : 'taskPlanning.wipWithin', {
        count: wip.count,
        limit: wip.limit,
      })
    : '';

  const isCustom = column.isDefault === false;

  return (
    <div
      draggable
      onDragStart={event => onDragStart(event, column.id)}
      onDragOver={onDragOver}
      onDragEnter={() => onDragEnter(column.id)}
      onDrop={event => onDrop(event, column.id)}
      data-reordering={isDragging || undefined}
      title={translate(locale, 'taskWorkspace.columnDragHint')}
      className="enterprise-task-column-header relative flex flex-shrink-0 cursor-grab select-none items-center gap-2 border-b px-3 py-2.5"
      style={{ borderTop: `2px solid ${columnAccentColor(column.color)}` }}
    >
      <h3 className="min-w-0 truncate text-[13px] font-semibold" title={column.columnLabel}>
        {column.columnLabel}
      </h3>
      {isCustom && (
        <span
          className="task-column-custom"
          title={translate(locale, 'taskWorkspace.customColumnHint', { status: statusLabel })}
        >
          {translate(locale, 'taskWorkspace.customColumn')}
        </span>
      )}
      <span className="task-column-metrics" title={countLabel}>
        <span aria-hidden="true">
          {visibleCount} · {translate(locale, 'taskWorkspace.columnPoints', { count: storyPoints })}
        </span>
        <span className="sr-only">
          {countLabel}, {translate(locale, 'taskWorkspace.totalColumnPoints', { count: storyPoints })}
        </span>
      </span>
      {wip && (
        <span
          className="task-column-wip ml-auto"
          data-over={wip.over || undefined}
          data-at-limit={wip.atLimit || undefined}
          title={wipLabel}
        >
          <span aria-hidden="true">
            {translate(locale, 'taskPlanning.wipBadge', { count: wip.count, limit: wip.limit })}
          </span>
          <span className="sr-only">{wipLabel}</span>
        </span>
      )}
      <div
        className={`relative ${wip ? '' : 'ml-auto'}`}
        onKeyDown={event => {
          if (event.key !== 'Escape' || !isMenuOpen) return;
          event.stopPropagation();
          onToggleMenu(column.id);
          menuTrigger.current?.focus();
        }}
      >
        <button
          ref={menuTrigger}
          type="button"
          onClick={event => {
            event.stopPropagation();
            onToggleMenu(column.id);
          }}
          onPointerDown={event => event.stopPropagation()}
          className="task-column-menu-trigger"
          data-open={isMenuOpen || undefined}
          aria-label={translate(locale, 'taskWorkspace.columnMenu', { name: column.columnLabel })}
          aria-expanded={isMenuOpen}
          aria-controls={isMenuOpen ? menuId : undefined}
        >
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="12" cy="5" r="1.8" />
            <circle cx="12" cy="12" r="1.8" />
            <circle cx="12" cy="19" r="1.8" />
          </svg>
        </button>
        {isMenuOpen && (
          <ColumnMenu
            id={menuId}
            column={column}
            locale={locale}
            statusLabel={statusLabel}
            onRename={onRename}
            onDelete={onDelete}
            onSetWipLimit={onSetWipLimit}
          />
        )}
      </div>
    </div>
  );
}

type ColumnMenuProps = Pick<
  TaskBoardColumnHeaderProps,
  'column' | 'locale' | 'statusLabel' | 'onRename' | 'onDelete' | 'onSetWipLimit'
> & { id: string };

function ColumnMenu({ id, column, locale, statusLabel, onRename, onDelete, onSetWipLimit }: ColumnMenuProps) {
  return (
    <div id={id} onPointerDown={event => event.stopPropagation()} className="task-column-menu">
      <p className="task-column-menu-flow">
        {translate(locale, 'taskWorkspace.columnWorkflow')}: <strong>{statusLabel}</strong>
      </p>
      <button
        type="button"
        className="task-column-menu-item"
        onClick={event => {
          event.stopPropagation();
          onRename(column);
        }}
      >
        <svg
          className="h-3.5 w-3.5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M4 20h4L19 9l-4-4L4 16v4z" />
        </svg>
        {translate(locale, 'taskWorkspace.editColumn')}
      </button>
      {onSetWipLimit && (
        <button
          type="button"
          className="task-column-menu-item"
          onClick={event => {
            event.stopPropagation();
            onSetWipLimit(column);
          }}
        >
          <svg
            className="h-3.5 w-3.5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M4 6h16M4 12h10M4 18h6" />
          </svg>
          {translate(locale, 'taskWorkspace.setWipLimit')}
        </button>
      )}
      <div className="task-column-menu-divider" />
      <button
        type="button"
        className="task-column-menu-item task-column-menu-danger"
        onClick={event => {
          event.stopPropagation();
          onDelete(column);
        }}
      >
        <svg
          className="mt-0.5 h-3.5 w-3.5 flex-none"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
        </svg>
        <span className="flex flex-col gap-0.5">
          <span>{translate(locale, 'taskWorkspace.deleteColumn')}</span>
          <span className="task-column-menu-hint">{translate(locale, 'taskWorkspace.deleteColumnHint')}</span>
        </span>
      </button>
    </div>
  );
}
