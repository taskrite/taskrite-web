import React from 'react';
import type { Status, SubTodo, Translator } from '../types';
import { STATUS_ORDER, statusLabel } from '../utils/todoPresentation';
import { ChecklistItems } from './ChecklistItems';

const MAX_SUGGESTIONS = 6;

export function TagsField({
  id,
  t,
  tags,
  knownTags,
  input,
  onInputChange,
  onCommitInput,
  onChange,
}: {
  id: string;
  t: Translator;
  tags: string[];
  knownTags: string[];
  input: string;
  onInputChange: (input: string) => void;
  onCommitInput: () => void;
  onChange: (tags: string[]) => void;
}) {
  const suggestions = knownTags.filter(tag => !tags.includes(tag)).slice(0, MAX_SUGGESTIONS);
  return (
    <div className="todo-editor-field">
      <label htmlFor={id} className="todos-field-label">
        {t('todos.detail.tags')}
      </label>
      <div className="todo-editor-tags">
        {tags.map(tag => (
          <span key={tag} className="todos-chip todos-chip-on">
            #{tag}
            <button
              type="button"
              aria-label={t('todosWave.removeFilter', { label: `#${tag}` })}
              onClick={() => onChange(tags.filter(item => item !== tag))}
            >
              ×
            </button>
          </span>
        ))}
        <input
          id={id}
          aria-label={t('todos.detail.tags')}
          value={input}
          placeholder={t('todosRedesign.editor.tagPlaceholder')}
          onChange={event => onInputChange(event.target.value)}
          onBlur={onCommitInput}
          onKeyDown={event => {
            if ((event.key === 'Enter' || event.key === ',') && !event.ctrlKey && !event.metaKey) {
              event.preventDefault();
              onCommitInput();
            }
            if (event.key === 'Backspace' && !input && tags.length) onChange(tags.slice(0, -1));
          }}
        />
      </div>
      {suggestions.length > 0 && (
        <div className="todo-editor-chips">
          <span className="todo-editor-hint">{t('todosRedesign.editor.frequentTags')}</span>
          {suggestions.map(tag => (
            <button
              key={tag}
              type="button"
              className="todos-chip todos-chip-sm todos-chip-dashed"
              onClick={() => onChange([...tags, tag])}
            >
              + #{tag}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function StatusField({
  id,
  t,
  value,
  onChange,
  label,
}: {
  id: string;
  t: Translator;
  value: Status;
  onChange: (status: Status) => void;
  label: string;
}) {
  return (
    <div className="todo-editor-field">
      <span className="todos-field-label" id={id}>
        {label}
      </span>
      <div role="radiogroup" aria-labelledby={id} className="todo-editor-chips">
        {STATUS_ORDER.map(status => (
          <button
            key={status}
            type="button"
            role="radio"
            aria-checked={value === status}
            className="todos-chip"
            onClick={() => onChange(status)}
          >
            {statusLabel(status, t)}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Checklist of an existing task; every change is saved immediately. */
export type TodoEditorChecklist = {
  items: SubTodo[];
  loading: boolean;
  busy: boolean;
  failed: boolean;
  onToggle: (subId: number, isCompleted: boolean) => void;
  onDelete: (subId: number) => void;
  onAdd: (title: string) => Promise<boolean>;
  onRetry: () => void;
};

export function SavedChecklistField({
  t,
  checklist: { items, loading, busy, failed, onToggle, onDelete, onRetry },
  children,
}: {
  t: Translator;
  checklist: Omit<TodoEditorChecklist, 'onAdd'>;
  /** The field that adds an item. */
  children: React.ReactNode;
}) {
  const doneCount = items.filter(item => item.isCompleted).length;
  return (
    <div className="todo-editor-field" aria-busy={loading || busy}>
      <div className="todo-editor-label-row">
        <span className="todos-field-label">{t('todos.enterprise.checklist')}</span>
        <span className="todo-editor-count">
          {loading ? '…' : t('todosWave.checkCount', { done: doneCount, total: items.length })}
        </span>
      </div>
      {items.length > 0 && (
        <progress
          className="todos-progress"
          value={doneCount}
          max={items.length}
          aria-label={t('todos.enterprise.checklist')}
        />
      )}
      {failed && (
        <p role="alert" className="todos-form-error">
          {t('todos.productivity.checklistError')}{' '}
          <button type="button" className="todos-link" onClick={onRetry}>
            {t('todos.productivity.retry')}
          </button>
        </p>
      )}
      <ChecklistItems items={items} busy={busy} onToggle={onToggle} onDelete={onDelete} />
      {children}
    </div>
  );
}

/** Titles collected for a task that does not exist yet. */
export function NewChecklistField({
  t,
  titles,
  onRemove,
  children,
}: {
  t: Translator;
  titles: string[];
  onRemove: (index: number) => void;
  /** The field that adds an item. */
  children: React.ReactNode;
}) {
  return (
    <div className="todo-editor-field">
      <span className="todos-field-label">{t('todos.enterprise.checklist')}</span>
      {titles.length > 0 && (
        <ul className="todos-checklist">
          {titles.map((title, index) => (
            <li key={`${title}-${index}`}>
              <span className="todos-check" aria-hidden="true" />
              <span>{title}</span>
              <button
                type="button"
                className="todos-icon-ghost"
                aria-label={t('todos.productivity.deleteItem')}
                onClick={() => onRemove(index)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {children}
    </div>
  );
}

export function ChecklistInput({
  t,
  value,
  onChange,
  onAdd,
  disabled = false,
}: {
  t: Translator;
  value: string;
  onChange: (value: string) => void;
  onAdd: () => void;
  disabled?: boolean;
}) {
  return (
    <input
      aria-label={t('todos.enterprise.subtaskPlaceholder')}
      placeholder={t('todosRedesign.editor.addItem')}
      value={value}
      disabled={disabled}
      maxLength={200}
      className="todo-editor-input todo-editor-add"
      onChange={event => onChange(event.target.value)}
      onKeyDown={event => {
        if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          onAdd();
        }
      }}
    />
  );
}
