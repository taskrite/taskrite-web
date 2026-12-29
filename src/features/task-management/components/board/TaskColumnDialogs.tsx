import React from 'react';
import type { ProductColumn, Task } from '../../types';
import {
  ColumnDeleteDialog,
  EditColumnModal,
  type ColumnColorChoice,
  type ColumnStatus,
  type ColumnStatusChoice,
} from './ColumnFormModal';

export type TaskColumnDialogsProps = {
  locale: string;
  columns: ProductColumn[];
  tasksByColumn: Record<number, Task[]>;
  selectedColumn: ProductColumn | null;
  setSelectedColumn: (column: null) => void;
  columnStatusOptions: ColumnStatusChoice[];
  columnColorOptions: ColumnColorChoice[];

  showRenameColumnModal: boolean;
  setShowRenameColumnModal: (open: boolean) => void;
  renameValue: string;
  setRenameValue: (name: string) => void;
  renameStatus: ColumnStatus;
  setRenameStatus: (status: ColumnStatus) => void;
  handleRenameColumn: (appearance: { icon: string; color: string }) => void;

  showDeleteColumnModal: boolean;
  setShowDeleteColumnModal: (open: boolean) => void;
  /** The column the server found tasks in that the board does not show: other sprints, the backlog or filtered out. */
  columnIdWithHiddenTasks: number | null;
  /** Deletes the selected column; tasks it still holds move to the destination first. */
  handleDeleteColumn: (destinationColumnId?: number | null) => void;
};

/** Edit and delete dialogs of the column picked in a board column's menu. */
export function TaskColumnDialogs({
  locale,
  columns,
  tasksByColumn,
  selectedColumn,
  setSelectedColumn,
  columnStatusOptions,
  columnColorOptions,
  showRenameColumnModal,
  setShowRenameColumnModal,
  renameValue,
  setRenameValue,
  renameStatus,
  setRenameStatus,
  handleRenameColumn,
  showDeleteColumnModal,
  setShowDeleteColumnModal,
  columnIdWithHiddenTasks,
  handleDeleteColumn,
}: TaskColumnDialogsProps) {
  const columnTasks = selectedColumn ? tasksByColumn[selectedColumn.id] || [] : [];
  const hasHiddenTasks = selectedColumn ? selectedColumn.id === columnIdWithHiddenTasks : false;
  const hasTasks = columnTasks.length > 0 || hasHiddenTasks;
  const destinations = React.useMemo(
    () => (selectedColumn ? columns.filter(column => column.id !== selectedColumn.id) : []),
    [columns, selectedColumn],
  );
  const [destinationId, setDestinationId] = React.useState<number | null>(null);
  React.useEffect(() => {
    if (!showDeleteColumnModal || !hasTasks) {
      setDestinationId(null);
      return;
    }

    setDestinationId(current => {
      if (current && destinations.some(column => column.id === current)) return current;
      return destinations[0]?.id ?? null;
    });
  }, [destinations, hasTasks, showDeleteColumnModal]);

  if (!selectedColumn) return null;
  return (
    <>
      {showRenameColumnModal && (
        <EditColumnModal
          column={selectedColumn}
          name={renameValue}
          status={renameStatus}
          statusOptions={columnStatusOptions}
          colorOptions={columnColorOptions}
          locale={locale}
          taskCount={columnTasks.length}
          storyPoints={columnTasks.reduce((sum, task) => sum + (task.storyPoints ?? 0), 0)}
          onNameChange={setRenameValue}
          onStatusChange={setRenameStatus}
          onClose={() => {
            setShowRenameColumnModal(false);
            setSelectedColumn(null);
            setRenameValue('');
          }}
          onSave={handleRenameColumn}
        />
      )}
      {showDeleteColumnModal && (
        <ColumnDeleteDialog
          column={selectedColumn}
          taskCount={columnTasks.length}
          hasHiddenTasks={hasHiddenTasks}
          destinations={destinations}
          destinationId={destinationId}
          locale={locale}
          onDestinationChange={setDestinationId}
          onCancel={() => {
            setShowDeleteColumnModal(false);
            setSelectedColumn(null);
          }}
          onConfirm={() => handleDeleteColumn(hasTasks ? destinationId : undefined)}
        />
      )}
    </>
  );
}
