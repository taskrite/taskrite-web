import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { ChecklistCounts } from '../utils/todoPresentation';

export function ChecklistProgress({
  counts: { done, total },
  empty = null,
}: {
  counts: ChecklistCounts;
  /** Shown when the task has no checklist. */
  empty?: React.ReactNode;
}) {
  const { t } = useI18n();
  if (total == null) return <span className="todos-subtle">{t('todosWave.checklistUnknown')}</span>;
  if (!total) return empty;
  return (
    <div className="todos-check-summary" data-complete={done === total || undefined}>
      <progress className="todos-progress" value={done} max={total} aria-label={t('todos.enterprise.checklist')} />
      <span>{t('todosWave.checkCount', { done, total })}</span>
    </div>
  );
}
