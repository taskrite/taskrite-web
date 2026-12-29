import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { DetailTab } from '../hooks/useTodoSelection';
import type { Status, SubTodo, Todo } from '../types';
import {
  buildTodoHistory,
  countChecklist,
  formatAbsoluteDate,
  formatDueDate,
  priorityLabel,
  STATUS_ORDER,
  statusLabel,
  type ChecklistCounts,
} from '../utils/todoPresentation';
import { TodoChecklistTab, type ChecklistTabActions } from './TodoChecklistTab';
import { TodoDeadline } from './TodoDeadline';
import { CloseIcon } from './TodoIcons';

const DETAIL_TABS: DetailTab[] = ['overview', 'checklist', 'history'];

type TodoDetailPanelProps = {
  todo: Todo;
  todayKey: string;
  titleRef: React.RefObject<HTMLHeadingElement | null>;
  activeTab: DetailTab;
  /** Undefined until the checklist has been read. */
  items: SubTodo[] | undefined;
  checklist: ChecklistTabActions;
  isPending: boolean;
  closesOnEscape: boolean;
  onTabChange: (tab: DetailTab) => void;
  onStatusChange: (status: Status) => void;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

export function TodoDetailPanel({
  todo,
  todayKey,
  titleRef,
  activeTab,
  items,
  checklist,
  isPending,
  closesOnEscape,
  onTabChange,
  onStatusChange,
  onClose,
  onEdit,
  onDelete,
}: TodoDetailPanelProps) {
  const { t, locale } = useI18n();
  const counts = countChecklist(todo, items);
  return (
    <aside
      className="todos-panel"
      aria-labelledby="todo-panel-title"
      onKeyDown={event => {
        if (event.key === 'Escape' && closesOnEscape) {
          event.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="todos-panel-head">
        <div className="min-w-0 flex-1">
          <span className="todos-overline">{t('todosRedesign.detail.label')}</span>
          <h2 id="todo-panel-title" ref={titleRef} tabIndex={-1} className="todos-detail-title">
            {todo.title}
          </h2>
        </div>
        <button type="button" className="todos-icon" aria-label={t('todos.detail.close')} onClick={onClose}>
          <CloseIcon />
        </button>
      </div>
      <div className="todos-panel-body">
        <div role="radiogroup" aria-label={t('todos.detail.status')} className="todos-segment todos-segment-fill">
          {STATUS_ORDER.map(status => (
            <button
              key={status}
              type="button"
              role="radio"
              aria-checked={todo.status === status}
              disabled={isPending}
              onClick={() => onStatusChange(status)}
            >
              {statusLabel(status, t)}
            </button>
          ))}
        </div>
        <TodoFacts todo={todo} todayKey={todayKey} />
        <DetailTabs activeTab={activeTab} checklistCounts={counts} onChange={onTabChange} />
        <div
          role="tabpanel"
          id="todo-detail-panel"
          aria-labelledby={`todo-tab-${activeTab}`}
          tabIndex={0}
          className="todos-tabpanel"
        >
          {activeTab === 'overview' && (
            <>
              <p className="todos-description">{todo.description || t('todos.enterprise.summaryFallback')}</p>
              <p className="todos-subtle">{t('todosWave.detailScope')}</p>
            </>
          )}
          {activeTab === 'checklist' && <TodoChecklistTab items={items} counts={counts} {...checklist} />}
          {activeTab === 'history' && (
            <ol className="todos-history">
              {buildTodoHistory(todo, items ?? [], t, locale).map(entry => (
                <li key={entry.id}>
                  <span aria-hidden="true" />
                  <div>
                    <p>{entry.title}</p>
                    <p className="todos-subtle">{entry.meta}</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
      <div className="todos-panel-foot">
        <button type="button" className="todos-button" onClick={onEdit}>
          {t('todos.detail.edit')}
        </button>
        <button type="button" className="todos-button todos-button-danger" onClick={onDelete}>
          {t('todos.productivity.deleteTask')}
        </button>
      </div>
    </aside>
  );
}

function TodoFacts({ todo, todayKey }: { todo: Todo; todayKey: string }) {
  const { t, locale } = useI18n();
  return (
    <dl className="todos-facts">
      <div>
        <dt>{t('todos.detail.priority')}</dt>
        <dd>
          <span className="todos-priority-mark" data-priority={todo.priority} aria-hidden="true" />
          {priorityLabel(todo.priority, t)}
        </dd>
      </div>
      <div>
        <dt>{t('todos.detail.dueDate')}</dt>
        <dd>
          {todo.dueDate ? (
            <>
              <TodoDeadline todo={todo} todayKey={todayKey} />
              <span className="todos-cell-muted">{formatDueDate(todo.dueDate, locale)}</span>
            </>
          ) : (
            t('todos.dateLabels.notScheduled')
          )}
        </dd>
      </div>
      <div>
        <dt>{t('todos.detail.tags')}</dt>
        <dd className="todos-tag-list">
          {todo.tags.length
            ? todo.tags.map(tag => (
                <span key={tag} className="todos-tag">
                  #{tag}
                </span>
              ))
            : t('todosRedesign.detail.noTags')}
        </dd>
      </div>
      <div>
        <dt>{t('todos.detail.createdAt')}</dt>
        <dd>{formatAbsoluteDate(todo.createdAt, locale)}</dd>
      </div>
      {todo.status === 'done' && todo.completedAt ? (
        <div>
          <dt>{t('todos.detail.completedAt')}</dt>
          <dd>{formatAbsoluteDate(todo.completedAt, locale)}</dd>
        </div>
      ) : null}
    </dl>
  );
}

function tabForKey(key: string, activeTab: DetailTab): DetailTab | undefined {
  const index = DETAIL_TABS.indexOf(activeTab);
  const count = DETAIL_TABS.length;
  if (key === 'Home') return DETAIL_TABS[0];
  if (key === 'End') return DETAIL_TABS[count - 1];
  if (key === 'ArrowRight') return DETAIL_TABS[(index + 1) % count];
  if (key === 'ArrowLeft') return DETAIL_TABS[(index + count - 1) % count];
  return undefined;
}

function DetailTabs({
  activeTab,
  checklistCounts,
  onChange,
}: {
  activeTab: DetailTab;
  checklistCounts: ChecklistCounts;
  onChange: (tab: DetailTab) => void;
}) {
  const { t } = useI18n();
  return (
    <div
      className="todos-detail-tabs"
      role="tablist"
      tabIndex={-1}
      aria-label={t('todos.detail.title')}
      onKeyDown={event => {
        const next = tabForKey(event.key, activeTab);
        if (!next) return;
        event.preventDefault();
        onChange(next);
        document.getElementById(`todo-tab-${next}`)?.focus();
      }}
    >
      {DETAIL_TABS.map(tab => (
        <button
          key={tab}
          id={`todo-tab-${tab}`}
          type="button"
          role="tab"
          aria-controls="todo-detail-panel"
          aria-selected={activeTab === tab}
          tabIndex={activeTab === tab ? 0 : -1}
          onClick={() => onChange(tab)}
        >
          {t(`todos.enterprise.${tab}`)}
          {tab === 'checklist' && checklistCounts.total ? (
            <span className="todos-tab-count" aria-hidden="true">
              {checklistCounts.done}/{checklistCounts.total}
            </span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
