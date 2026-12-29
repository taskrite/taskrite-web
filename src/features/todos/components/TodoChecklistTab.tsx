import { useI18n } from '@/context/LanguageContext';
import type { SubTodo } from '../types';
import type { ChecklistCounts } from '../utils/todoPresentation';
import { ChecklistItems } from './ChecklistItems';

export type ChecklistTabActions = {
  loading: boolean;
  busy: boolean;
  failed: boolean;
  draft: string;
  onDraftChange: (draft: string) => void;
  onAdd: () => void;
  onToggle: (itemId: number, isCompleted: boolean) => void;
  onDelete: (itemId: number) => void;
  onRetry: () => void;
};

export function TodoChecklistTab({
  items,
  counts: { done, total },
  loading,
  busy,
  failed,
  draft,
  onDraftChange,
  onAdd,
  onToggle,
  onDelete,
  onRetry,
}: ChecklistTabActions & { items: SubTodo[] | undefined; counts: ChecklistCounts }) {
  const { t } = useI18n();

  const renderItems = () => {
    if (loading) return <div className="todos-row-skeleton animate-pulse" aria-hidden="true" />;
    if (items?.length) return <ChecklistItems items={items} busy={busy} onToggle={onToggle} onDelete={onDelete} />;
    return failed ? null : <p className="todos-subtle">{t('todos.enterprise.checklistEmptyBody')}</p>;
  };

  return (
    <div aria-busy={busy || loading} className="todos-checklist-block">
      {failed ? (
        <div role="alert" className="todos-form-error">
          {t('todos.productivity.checklistError')}{' '}
          <button type="button" className="todos-link" onClick={onRetry}>
            {t('todos.productivity.retry')}
          </button>
        </div>
      ) : null}
      <div className="todos-checklist-summary">
        <span>{total == null ? t('todosWave.checklistUnknown') : t('todosWave.checkCount', { done, total })}</span>
        {total ? <span>{Math.round((done / total) * 100)}%</span> : null}
      </div>
      {total ? (
        <progress className="todos-progress" value={done} max={total} aria-label={t('todos.enterprise.checklist')} />
      ) : null}
      {renderItems()}
      <input
        aria-label={t('todos.enterprise.subtaskPlaceholder')}
        value={draft}
        disabled={loading || busy || !items}
        onChange={event => onDraftChange(event.target.value)}
        onKeyDown={event => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          onAdd();
        }}
        placeholder={t('todosRedesign.editor.addItem')}
        className="todos-input todos-add-item"
      />
    </div>
  );
}
