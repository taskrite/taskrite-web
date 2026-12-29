import { useCallback, useMemo, useState } from 'react';
import type { User } from '@/context/AuthContext';
import { translate } from '@/i18n';
import type { Locale } from '@/i18n/index';
import { updateColumnWipLimit } from '../api/taskPlanningApi';
import type { ColumnFormValue, ColumnStatus, ColumnStatusChoice } from '../components/board/ColumnFormModal';
import type { ProductColumn, Task } from '../types';
import { getColumnColorOptions } from '../utils/taskDisplay';
import type { AppDialog, StateSetter } from './lib/workspaceTypes';
import { useTaskColumnMutations } from './useTaskColumnMutations';
import type { TaskFeedback } from './useTaskFeedback';

const EMPTY_COLUMN_FORM: ColumnFormValue = { columnLabel: '', icon: 'note', color: 'blue', status: 'todo' };
const MAX_WIP_LIMIT = 999;

/** The typed WIP limit: null clears it, undefined is not a valid limit. */
const parseWipLimit = (value: string): number | null | undefined => {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const limit = Number(trimmed);
  return Number.isInteger(limit) && limit >= 1 && limit <= MAX_WIP_LIMIT ? limit : undefined;
};

const buildStatusChoices = (t: (key: string) => string, locale: Locale): ColumnStatusChoice[] => [
  {
    value: 'todo',
    label: t('taskManagement.todo'),
    hint: translate(locale, 'ui.taskManagement.plannedWaitingWork'),
  },
  {
    value: 'inprogress',
    label: t('taskManagement.inProgress'),
    hint: translate(locale, 'ui.taskManagement.activelyMovingWorkflow'),
  },
  {
    value: 'review',
    label: translate(locale, 'ui.taskManagement.review'),
    hint: translate(locale, 'ui.taskManagement.workWaitingReviewFeedback'),
  },
  {
    value: 'done',
    label: t('taskManagement.done'),
    hint: translate(locale, 'ui.taskManagement.completedDeliveries'),
  },
];

type TaskColumnEditorOptions = {
  currentProductId: number | null;
  user: User | null;
  columns: ProductColumn[];
  setColumns: StateSetter<ProductColumn[]>;
  tasksByColumn: Record<number, Task[]>;
  t: (key: string) => string;
  appDialog: AppDialog;
  feedback: TaskFeedback;
};

/** Adds, edits, reorders and deletes the board's columns. */
export function useTaskColumnEditor({
  currentProductId,
  user,
  columns,
  setColumns,
  tasksByColumn,
  t,
  appDialog,
  feedback: { addNotification, locale, notifyModalSuccess, reportError },
}: TaskColumnEditorOptions) {
  const [draggedColumnId, setDraggedColumnId] = useState<number | null>(null);
  const [dragOverColumnId, setDragOverColumnId] = useState<number | null>(null);
  const [showAddColumnModal, setShowAddColumnModal] = useState(false);
  const [columnFormData, setColumnFormData] = useState<ColumnFormValue>(EMPTY_COLUMN_FORM);
  const [selectedColumn, setSelectedColumn] = useState<ProductColumn | null>(null);
  const [showRenameColumnModal, setShowRenameColumnModal] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [renameStatus, setRenameStatus] = useState<ColumnStatus>('todo');
  const [showDeleteColumnModal, setShowDeleteColumnModal] = useState(false);
  const [columnIdWithHiddenTasks, setColumnIdWithHiddenTasks] = useState<number | null>(null);
  const columnStatusOptions = useMemo(() => buildStatusChoices(t, locale), [locale, t]);
  const columnColorOptions = useMemo(() => getColumnColorOptions(locale), [locale]);

  const cancelColumnDrag = () => {
    setDraggedColumnId(null);
    setDragOverColumnId(null);
  };
  const closeAddColumnModal = useCallback(() => {
    setShowAddColumnModal(false);
    setColumnFormData({ ...EMPTY_COLUMN_FORM, icon: '📌' });
  }, []);
  const closeRenameColumnModal = useCallback(() => {
    setShowRenameColumnModal(false);
    setSelectedColumn(null);
    setRenameValue('');
    setRenameStatus('todo');
  }, []);
  const closeDeleteColumnModal = useCallback(() => {
    setShowDeleteColumnModal(false);
    setSelectedColumn(null);
  }, []);

  const mutations = useTaskColumnMutations({
    columns,
    setColumns,
    currentProductId,
    user,
    addNotification,
    notifyModalSuccess,
    columnFormData,
    setColumnFormData,
    selectedColumn,
    selectedColumnTaskCount: selectedColumn ? (tasksByColumn[selectedColumn.id] || []).length : 0,
    onTargetColumnRequired: setColumnIdWithHiddenTasks,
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
  });

  const handleSetColumnWipLimit = useCallback(
    async (column: ProductColumn) => {
      const value = await appDialog.input({
        title: translate(locale, 'taskPlanning.wipDialogTitle', { column: column.columnLabel }),
        description: translate(locale, 'taskPlanning.wipLimitHint'),
        label: translate(locale, 'taskPlanning.wipLimit'),
        defaultValue: column.wipLimit ? String(column.wipLimit) : '',
        maxLength: String(MAX_WIP_LIMIT).length,
        confirmText: translate(locale, 'taskPlanning.save'),
      });
      if (value === null) return;
      const limit = parseWipLimit(value);
      if (limit === undefined) {
        addNotification(translate(locale, 'taskPlanning.wipInvalid'), 'error');
        return;
      }
      try {
        const saved = await updateColumnWipLimit(column.id, limit);
        setColumns(current => current.map(item => (item.id === column.id ? { ...item, wipLimit: saved } : item)));
        addNotification(
          translate(locale, saved ? 'taskPlanning.wipSaved' : 'taskPlanning.wipCleared', {
            column: column.columnLabel,
            limit: saved ?? 0,
          }),
          'success',
        );
      } catch (error) {
        reportError(error);
      }
    },
    [addNotification, appDialog, locale, reportError, setColumns],
  );

  return {
    ...mutations,
    draggedColumnId,
    dragOverColumnId,
    cancelColumnDrag,
    showAddColumnModal,
    setShowAddColumnModal,
    closeAddColumnModal,
    columnFormData,
    setColumnFormData,
    columnStatusOptions,
    columnColorOptions,
    selectedColumn,
    setSelectedColumn,
    showRenameColumnModal,
    setShowRenameColumnModal,
    closeRenameColumnModal,
    renameValue,
    setRenameValue,
    renameStatus,
    setRenameStatus,
    showDeleteColumnModal,
    setShowDeleteColumnModal,
    closeDeleteColumnModal,
    columnIdWithHiddenTasks,
    handleSetColumnWipLimit,
  };
}
