import { useI18n } from '@/context/LanguageContext';
import type { QuickCreate } from '../hooks/useTodoCreation';
import type { Status } from '../types';

export function QuickCreateForm({ status, quickCreate }: { status: Status; quickCreate: QuickCreate }) {
  const { t } = useI18n();
  const { title, saving, changeTitle, cancel, submit, start } = quickCreate;
  if (quickCreate.status !== status) {
    return (
      <button type="button" className="todos-quick-add" onClick={() => start(status)}>
        + {t('todos.enterprise.quickAdd')}
      </button>
    );
  }
  return (
    <div className="todos-quick-create">
      <input
        autoFocus
        disabled={saving}
        aria-label={t('todos.enterprise.title')}
        maxLength={100}
        value={title}
        onChange={event => changeTitle(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            void submit(status);
          }
          if (event.key === 'Escape') cancel();
        }}
        placeholder={t('todos.enterprise.titlePlaceholder')}
        className="todos-input"
      />
      <div className="todos-quick-create-actions">
        <button type="button" className="todos-button" onClick={cancel}>
          {t('todos.detail.cancelEdit')}
        </button>
        <button
          type="button"
          className="todos-button todos-button-primary"
          disabled={!title.trim() || saving}
          onClick={() => void submit(status)}
        >
          {saving ? t('todos.detail.saving') : t('todos.enterprise.add')}
        </button>
      </div>
    </div>
  );
}
