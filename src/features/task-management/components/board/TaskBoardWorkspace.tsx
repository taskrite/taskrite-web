import React from 'react';
import type { Task } from '../../types';
import { EMPTY_BOARD_FILTER } from '../../utils/board/boardViews';
import { COLUMN_ICON_OPTIONS } from '../../utils/taskDisplay';
import ColumnFormModal, { type ColumnColorChoice, type ColumnFormValue } from './ColumnFormModal';
import { TaskBoardCanvas, type TaskBoardCanvasProps } from './TaskBoardCanvas';
import { TaskBoardToolbar, type TaskBoardToolbarProps } from './TaskBoardToolbar';
import { TaskDragPreview } from './TaskDragPreview';

type TaskBoardWorkspaceProps = Omit<TaskBoardToolbarProps, 'showBoard' | 'onClearAllFilters'> &
  Omit<TaskBoardCanvasProps, 'onCreateInColumn'> & {
    /** The list and the timeline use only the toolbar. */
    showBoard?: boolean;
    handleOpenModal: (task?: Task, createInBacklog?: boolean, columnId?: number) => unknown;
    mousePos: { x: number; y: number };
    showAddColumnModal: boolean;
    columnFormData: ColumnFormValue;
    columnColorOptions: ColumnColorChoice[];
    setColumnFormData: React.Dispatch<React.SetStateAction<ColumnFormValue>>;
    handleSaveColumn: () => void;
  };

/** The filter toolbar shared by all task views and, for the board view, the board below it. */
export default function TaskBoardWorkspace({ showBoard = true, handleOpenModal, ...props }: TaskBoardWorkspaceProps) {
  const { setFilter, setAssigneeDropdownOpen, setShowAddColumnModal, setColumnFormData, draggedTask, locale } = props;
  // Kept here, not in the canvas: the canvas unmounts while the list or timeline is shown.
  const [phoneColumnId, setPhoneColumnId] = React.useState<number | null>(null);

  const clearAllFilters = () => {
    setFilter({ ...EMPTY_BOARD_FILTER });
    setAssigneeDropdownOpen(false);
  };
  const closeColumnForm = () => {
    setShowAddColumnModal(false);
    setColumnFormData({ columnLabel: '', icon: COLUMN_ICON_OPTIONS[0], color: 'blue', status: 'todo' });
  };

  return (
    <>
      <TaskBoardToolbar {...props} showBoard={showBoard} onClearAllFilters={clearAllFilters} />
      {showBoard && (
        <>
          <TaskBoardCanvas
            {...props}
            onCreateInColumn={column => void handleOpenModal(undefined, false, column.id)}
            phoneColumnId={phoneColumnId}
            onSelectPhoneColumn={setPhoneColumnId}
            onClearFilters={clearAllFilters}
          />
          {draggedTask && <TaskDragPreview locale={locale} task={draggedTask} mousePos={props.mousePos} />}
          {props.showAddColumnModal && (
            <ColumnFormModal
              mode="new"
              value={props.columnFormData}
              statusOptions={props.columnStatusOptions}
              colorOptions={props.columnColorOptions}
              locale={locale}
              onChange={setColumnFormData}
              onClose={closeColumnForm}
              onSave={props.handleSaveColumn}
            />
          )}
        </>
      )}
    </>
  );
}
