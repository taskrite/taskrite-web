import React from 'react';
import { translate } from '@/i18n';
import type { SprintItem } from '../../api/taskData';
import type { ProductColumn, Task } from '../../types';
import type { TaskDropPosition } from '../../utils/board/boardOrdering';
import { ColumnQuickCreate } from './ColumnQuickCreate';
import { TaskBoardColumn, type TaskBoardColumnProps } from './TaskBoardColumn';

type SharedColumnProps = Pick<
  TaskBoardColumnProps,
  | 'theme'
  | 'locale'
  | 't'
  | 'columns'
  | 'density'
  | 'cardDisplaySettings'
  | 'openTaskMenuId'
  | 'todayIso'
  | 'isColumnDone'
  | 'resolveAssigneeOption'
  | 'getTaskAssigneeAvatarUrl'
  | 'canDeleteTasks'
  | 'currentUserId'
>;

export type TaskBoardColumnsProps = SharedColumnProps & {
  currentSprint: SprintItem | null;
  hasActiveFilters: boolean;
  tasksByColumn: Record<number, Task[]>;
  totalTasksByColumn: Record<number, Task[]>;
  boardColumnWidth: number;
  getColumnStatusLabel: (status: ProductColumn['status']) => string;

  draggedColumnId: number | null;
  dragOverColumnId: number | null;
  handleColumnDragLeave: () => void;
  handleColumnDragStart: (event: React.DragEvent, columnId: number) => void;
  handleColumnDragOver: (event: React.DragEvent) => void;
  handleColumnDragEnter: (columnId: number) => void;
  handleColumnDrop: (event: React.DragEvent, columnId: number) => void;

  openColumnMenuId: number | null;
  setOpenColumnMenuId: React.Dispatch<React.SetStateAction<number | null>>;
  setSelectedColumn: React.Dispatch<React.SetStateAction<ProductColumn | null>>;
  setRenameValue: React.Dispatch<React.SetStateAction<string>>;
  setRenameStatus: React.Dispatch<React.SetStateAction<ProductColumn['status']>>;
  /** Opens the WIP limit editor for a column. */
  onSetColumnWipLimit?: (column: ProductColumn) => void;
  setShowRenameColumnModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowDeleteColumnModal: React.Dispatch<React.SetStateAction<boolean>>;
  onCreateInColumn?: (column: ProductColumn) => void;
  /** Inline create from a column footer; resolves true when the task was created. */
  onQuickCreateInColumn?: (column: ProductColumn, title: string) => Promise<boolean>;

  draggedTask: Task | null;
  dragSource: number | undefined;
  handleDropTask: (columnId: number, position?: TaskDropPosition) => void;
  handleMouseDown: (event: React.MouseEvent, task: Task) => void;
  handleMouseUpOnTask: (task: Task) => void;

  setOpenTaskMenuId: React.Dispatch<React.SetStateAction<number | null>>;
  setSelectedTask: React.Dispatch<React.SetStateAction<Task | null>>;
  setEditDetailTab: React.Dispatch<
    React.SetStateAction<'edit' | 'preview' | 'subtasks' | 'documents' | 'timetracking' | 'history' | 'commits'>
  >;
  setShowTaskDetail: React.Dispatch<React.SetStateAction<boolean>>;
  setPendingTaskDelete: React.Dispatch<React.SetStateAction<{ id: number; title: string } | null>>;
  /** Card menu: move to another column / copy the task link. */
  handleMoveTaskToColumn?: (task: Task, columnId: number) => void;
  handleCopyTaskCardLink?: (task: Task) => void;
  handleAssignTaskToMe?: (task: Task) => void;
  handleMoveTaskToBacklog?: (task: Task) => void;
  handleDuplicateTask?: (task: Task) => void;
};

/** The board's columns. */
export function TaskBoardColumns({
  onlyColumnId,
  onClearFilters,
  ...board
}: TaskBoardColumnsProps & {
  /** Phones show a single column at a time. */
  onlyColumnId?: number;
  onClearFilters: () => void;
}) {
  const { columns, locale, hasActiveFilters, currentSprint, onQuickCreateInColumn, onCreateInColumn } = board;
  const { setOpenColumnMenuId, setSelectedColumn, setOpenTaskMenuId } = board;
  const { totalTasksByColumn } = board;
  // Memoized because the board renders again on every pointer move of a drag.
  const pointsByColumn = React.useMemo(
    () =>
      new Map(
        columns.map(column => [
          column.id,
          (totalTasksByColumn[column.id] ?? []).reduce((sum, task) => sum + (task.storyPoints ?? 0), 0),
        ]),
      ),
    [columns, totalTasksByColumn],
  );
  const closeColumnMenu = () => setOpenColumnMenuId(null);
  const closeTaskMenu = () => setOpenTaskMenuId(null);
  /** A card menu command that closes the menu first; stays undefined when the command is not available. */
  const menuCommand = <Args extends unknown[]>(command: ((...args: Args) => void) | undefined) =>
    command &&
    ((...args: Args) => {
      closeTaskMenu();
      command(...args);
    });
  const quickCreate = currentSprint ? onQuickCreateInColumn : undefined;
  // Filtered: clear the filters. Unfiltered: add a task here, unless the inline "Create task" field is already below.
  const emptyActionFor = (column: ProductColumn) => {
    if (hasActiveFilters) return onClearFilters;
    return !quickCreate && onCreateInColumn ? () => onCreateInColumn(column) : undefined;
  };

  return (
    <>
      {columns
        .filter(column => onlyColumnId === undefined || column.id === onlyColumnId)
        .map((column, index) => {
          const columnTasks = board.tasksByColumn[column.id] || [];
          const totalColumnTasks = totalTasksByColumn[column.id] || [];
          return (
            <TaskBoardColumn
              key={`column-${column.id || index}`}
              width={board.boardColumnWidth}
              footer={
                quickCreate ? (
                  <ColumnQuickCreate
                    columnLabel={column.columnLabel}
                    locale={locale}
                    onCreate={title => quickCreate(column, title)}
                  />
                ) : undefined
              }
              isColumnDragging={board.draggedColumnId === column.id}
              isColumnDragTarget={board.dragOverColumnId === column.id}
              onColumnDragLeave={board.handleColumnDragLeave}
              column={column}
              taskCount={columnTasks.length}
              totalTaskCount={totalColumnTasks.length}
              isFiltered={hasActiveFilters}
              storyPoints={pointsByColumn.get(column.id) ?? 0}
              onEmptyAction={emptyActionFor(column)}
              emptyActionLabel={translate(
                locale,
                hasActiveFilters ? 'taskWorkspace.clearFilters' : 'taskWorkspace.addToColumn',
              )}
              isMenuOpen={board.openColumnMenuId === column.id}
              theme={board.theme}
              locale={locale}
              statusLabel={board.getColumnStatusLabel(column.status)}
              t={board.t}
              onDragStart={board.handleColumnDragStart}
              onDragOver={board.handleColumnDragOver}
              onDragEnter={board.handleColumnDragEnter}
              onDrop={board.handleColumnDrop}
              onToggleMenu={columnId => setOpenColumnMenuId(current => (current === columnId ? null : columnId))}
              onRename={targetColumn => {
                closeColumnMenu();
                setSelectedColumn(targetColumn);
                board.setRenameValue(targetColumn.columnLabel);
                board.setRenameStatus(targetColumn.status || 'todo');
                board.setShowRenameColumnModal(true);
              }}
              onDelete={targetColumn => {
                closeColumnMenu();
                setSelectedColumn(targetColumn);
                board.setShowDeleteColumnModal(true);
              }}
              onSetWipLimit={
                board.onSetColumnWipLimit &&
                (targetColumn => {
                  closeColumnMenu();
                  board.onSetColumnWipLimit?.(targetColumn);
                })
              }
              tasks={columnTasks}
              columns={columns}
              density={board.density}
              cardDisplaySettings={board.cardDisplaySettings}
              draggedTaskId={board.draggedTask?.id ?? null}
              isDragSource={board.dragSource === column.id}
              isDraggingTask={Boolean(board.draggedTask)}
              openTaskMenuId={board.openTaskMenuId}
              todayIso={board.todayIso}
              isColumnDone={board.isColumnDone}
              resolveAssigneeOption={board.resolveAssigneeOption}
              getTaskAssigneeAvatarUrl={board.getTaskAssigneeAvatarUrl}
              onDropTask={board.handleDropTask}
              onTaskMouseDown={board.handleMouseDown}
              onTaskMouseUp={board.handleMouseUpOnTask}
              onToggleTaskMenu={taskId => setOpenTaskMenuId(current => (current === taskId ? null : taskId))}
              onCloseTaskMenu={closeTaskMenu}
              onOpenTaskDetail={targetTask => {
                closeTaskMenu();
                board.setSelectedTask(targetTask);
                board.setEditDetailTab('edit');
                board.setShowTaskDetail(true);
              }}
              canDeleteTasks={board.canDeleteTasks}
              onMoveTask={menuCommand(board.handleMoveTaskToColumn)}
              onCopyTaskLink={menuCommand(board.handleCopyTaskCardLink)}
              onAssignTaskToMe={menuCommand(board.handleAssignTaskToMe)}
              onMoveTaskToBacklog={menuCommand(board.handleMoveTaskToBacklog)}
              onDuplicateTask={menuCommand(board.handleDuplicateTask)}
              currentUserId={board.currentUserId}
              onDeleteTask={targetTask => {
                closeTaskMenu();
                board.setPendingTaskDelete({ id: targetTask.id, title: targetTask.title });
              }}
            />
          );
        })}
    </>
  );
}
