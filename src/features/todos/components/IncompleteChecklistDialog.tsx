import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import type { PendingCompletion } from '../hooks/useOpenSurfaces';

export function IncompleteChecklistDialog({
  completion,
  onCancel,
  onConfirm,
}: {
  completion: PendingCompletion;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { theme } = useTheme();
  const { t } = useI18n();
  return (
    <EnterpriseModal
      theme={theme}
      ariaLabel={t('todos.enterprise.incompleteSubtasksTitle')}
      open
      onClose={onCancel}
      className="todos-modal todo-editor max-w-[520px]"
    >
      <div className="todo-editor-head">
        <div className="min-w-0 flex-1">
          <h2>{t('todos.enterprise.incompleteSubtasksTitle')}</h2>
          <p className="todos-subtle">{t('todos.subtasks.confirmDoneWithIncomplete')}</p>
        </div>
      </div>
      <div className="todo-editor-body">
        <div className="todos-confirm-box">
          <p className="todos-confirm-title">{completion.title}</p>
          <p className="todos-subtle">
            {completion.incompleteCount}/{completion.totalCount} {t('todos.subtasks.incompleteLabel')}
          </p>
        </div>
      </div>
      <div className="todo-editor-foot">
        <span className="flex-1" />
        <button type="button" className="todos-button" onClick={onCancel}>
          {t('todos.detail.cancelEdit')}
        </button>
        <button type="button" className="todos-button todos-button-primary" onClick={onConfirm}>
          {t('todos.enterprise.markAsDone')}
        </button>
      </div>
    </EnterpriseModal>
  );
}
