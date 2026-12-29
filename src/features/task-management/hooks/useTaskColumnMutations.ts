import { ensureApiSuccess, getApiErrorMessage } from '@/lib/api/apiErrors';
import { useI18n } from '@/context/LanguageContext';
import { translate } from '@/i18n';
import { errorStatus } from '@/lib/api/errorShape';
import React from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type { ProductColumn } from '../types';

type ColumnFormData = {
  columnLabel: string;
  icon: string;
  color: string;
  status: 'todo' | 'inprogress' | 'review' | 'done';
};

type UseTaskColumnMutationsOptions = {
  columns: ProductColumn[];
  setColumns: React.Dispatch<React.SetStateAction<ProductColumn[]>>;
  currentProductId?: number | null;
  /** Only checked for presence: columns are saved for a signed-in user. */
  user: unknown;
  addNotification: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  notifyModalSuccess: (messageTr: string, messageEn: string) => void;
  columnFormData: ColumnFormData;
  setColumnFormData: React.Dispatch<React.SetStateAction<ColumnFormData>>;
  selectedColumn: ProductColumn | null;
  selectedColumnTaskCount?: number;
  /** The server refused a delete because the column still holds tasks and no target was given. */
  onTargetColumnRequired: (columnId: number) => void;
  setSelectedColumn: React.Dispatch<React.SetStateAction<ProductColumn | null>>;
  renameValue: string;
  setRenameValue: React.Dispatch<React.SetStateAction<string>>;
  renameStatus: 'todo' | 'inprogress' | 'review' | 'done';
  setRenameStatus: React.Dispatch<React.SetStateAction<'todo' | 'inprogress' | 'review' | 'done'>>;
  draggedColumnId: number | null;
  setDraggedColumnId: React.Dispatch<React.SetStateAction<number | null>>;
  setDragOverColumnId: React.Dispatch<React.SetStateAction<number | null>>;
  setShowAddColumnModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowRenameColumnModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowDeleteColumnModal: React.Dispatch<React.SetStateAction<boolean>>;
};

const emptyColumnForm: ColumnFormData = {
  columnLabel: '',
  icon: 'note',
  color: 'blue',
  status: 'todo',
};

const MAX_PRODUCT_COLUMNS = 10;

export function useTaskColumnMutations({
  columns,
  setColumns,
  currentProductId,
  user,
  addNotification,
  notifyModalSuccess,
  columnFormData,
  setColumnFormData,
  selectedColumn,
  selectedColumnTaskCount = 0,
  onTargetColumnRequired,
  setSelectedColumn,
  renameValue,
  setRenameValue,
  renameStatus,
  setRenameStatus,
  draggedColumnId,
  setDraggedColumnId,
  setDragOverColumnId,
  setShowAddColumnModal,
  setShowRenameColumnModal,
  setShowDeleteColumnModal,
}: UseTaskColumnMutationsOptions) {
  const { locale } = useI18n();
  const handleColumnDragStart = React.useCallback(
    (e: React.DragEvent, columnId: number) => {
      setDraggedColumnId(columnId);
      e.dataTransfer.effectAllowed = 'move';
    },
    [setDraggedColumnId],
  );

  const handleColumnDragOver = React.useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);

  const handleColumnDragEnter = React.useCallback(
    (columnId: number) => {
      setDragOverColumnId(prev => {
        if (draggedColumnId && draggedColumnId !== columnId) {
          return columnId;
        }
        return prev;
      });
    },
    [draggedColumnId, setDragOverColumnId],
  );

  const handleColumnDragLeave = React.useCallback(() => {
    setDragOverColumnId(null);
  }, [setDragOverColumnId]);

  const handleSaveColumn = async () => {
    if (!columnFormData.columnLabel.trim() || !currentProductId || !user) {
      addNotification(translate(locale, 'ui.taskManagement.columnNameRequired'), 'warning');
      return;
    }

    if (columns.length >= MAX_PRODUCT_COLUMNS) {
      addNotification(translate(locale, 'ui.taskManagement.columnLimit', { max: MAX_PRODUCT_COLUMNS }), 'warning');
      return;
    }

    try {
      const response = await authFetch(API_URLS.productColumns, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: currentProductId,
          columnLabel: columnFormData.columnLabel,
          columnName: columnFormData.columnLabel.toLowerCase().replace(/\s+/g, '-'),
          icon: columnFormData.icon,
          color: columnFormData.color,
          status: columnFormData.status,
          columnOrder: columns.length,
        }),
      });

      await ensureApiSuccess(response, 'task.column');

      const result = await response.json();
      const newColumn: ProductColumn = {
        id: result.id,
        productId: currentProductId,
        columnName: columnFormData.columnLabel.toLowerCase().replace(/\s+/g, '-'),
        columnLabel: columnFormData.columnLabel,
        columnOrder: columns.length,
        icon: columnFormData.icon,
        color: columnFormData.color,
        status: columnFormData.status,
        isDefault: false,
      };

      setColumns([...columns, newColumn]);
      notifyModalSuccess('Kolon oluşturuldu.', 'Column created successfully.');
      setShowAddColumnModal(false);
      setColumnFormData(emptyColumnForm);
    } catch (error: unknown) {
      console.error('Column save error:', error);
      addNotification(getApiErrorMessage(error, { locale, operation: 'task.column' }), 'error');
    }
  };

  /** Saves the edit form: name and workflow status from state, icon and color from the form when it sends them. */
  const handleRenameColumn = async (appearance?: { icon: string; color: string }) => {
    if (!renameValue.trim() || !selectedColumn || !currentProductId) {
      addNotification(translate(locale, 'ui.taskManagement.columnNameRequired'), 'warning');
      return;
    }

    try {
      const response = await authFetch(`${API_URLS.productColumns}/${selectedColumn.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: currentProductId,
          columnLabel: renameValue,
          columnName: selectedColumn.columnName,
          icon: appearance?.icon ?? selectedColumn.icon,
          color: appearance?.color ?? selectedColumn.color,
          status: renameStatus,
        }),
      });

      await ensureApiSuccess(response, 'task.column');

      setColumns(
        columns.map(col =>
          col.id === selectedColumn.id
            ? { ...col, columnLabel: renameValue, status: renameStatus, ...(appearance ?? {}) }
            : col,
        ),
      );

      notifyModalSuccess('Kolon güncellendi.', 'Column updated successfully.');
      setShowRenameColumnModal(false);
      setSelectedColumn(null);
      setRenameValue('');
      setRenameStatus('todo');
    } catch (error: unknown) {
      console.error('Column rename error:', error);
      addNotification(getApiErrorMessage(error, { locale, operation: 'task.column' }), 'error');
    }
  };

  const handleDeleteColumn = async (destinationColumnId?: number | null) => {
    if (!selectedColumn || !currentProductId) return;

    if (selectedColumnTaskCount > 0 && !destinationColumnId) {
      addNotification(translate(locale, 'ui.taskManagement.chooseTargetColumn'), 'warning');
      return;
    }

    try {
      const response = await authFetch(`${API_URLS.productColumns}/${selectedColumn.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: destinationColumnId ? JSON.stringify({ destinationColumnId }) : undefined,
      });

      await ensureApiSuccess(response, 'task.column');

      setColumns(columns.filter(col => col.id !== selectedColumn.id));
      notifyModalSuccess(
        destinationColumnId ? 'Tasklar taşındı ve kolon silindi.' : 'Kolon silindi.',
        destinationColumnId ? 'Tasks moved and column deleted successfully.' : 'Column deleted successfully.',
      );
      setShowDeleteColumnModal(false);
      setSelectedColumn(null);
    } catch (error: unknown) {
      if (errorStatus(error) === 409 && !destinationColumnId) {
        onTargetColumnRequired(selectedColumn.id);
        addNotification(translate(locale, 'ui.taskManagement.chooseTargetColumn'), 'warning');
        return;
      }
      console.error('Column delete error:', error);
      addNotification(getApiErrorMessage(error, { locale, operation: 'task.column' }), 'error');
    }
  };

  const handleColumnDrop = async (e: React.DragEvent, targetColumnId: number) => {
    e.preventDefault();
    if (!draggedColumnId || draggedColumnId === targetColumnId || !currentProductId) return;

    const draggedIndex = columns.findIndex(column => column.id === draggedColumnId);
    const targetIndex = columns.findIndex(column => column.id === targetColumnId);
    if (draggedIndex === -1 || targetIndex === -1) return;

    const newColumns = [...columns];
    const [draggedCol] = newColumns.splice(draggedIndex, 1);
    newColumns.splice(targetIndex, 0, draggedCol);

    const reorderedColumns = newColumns.map((col, idx) => ({ ...col, columnOrder: idx }));
    setColumns(reorderedColumns);

    try {
      const response = await authFetch(API_URLS.productColumnsReorder, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: currentProductId,
          columnOrders: reorderedColumns.map(col => ({
            columnId: col.id,
            order: col.columnOrder,
          })),
        }),
      });

      await ensureApiSuccess(response, 'task.column');
    } catch (error) {
      console.error('Column reorder error:', error);
      setColumns(columns);
      addNotification(getApiErrorMessage(error, { locale, operation: 'task.column' }), 'error');
    } finally {
      setDraggedColumnId(null);
      setDragOverColumnId(null);
    }
  };

  return {
    handleColumnDragStart,
    handleColumnDragOver,
    handleColumnDragEnter,
    handleColumnDragLeave,
    handleSaveColumn,
    handleRenameColumn,
    handleDeleteColumn,
    handleColumnDrop,
  };
}
