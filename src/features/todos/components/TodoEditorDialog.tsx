import React from 'react';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { DateInput } from '@/components/ui/DatePicker';
import { localDayKey } from '@/lib/format/businessTime';
import type { Priority, TodoEditorValues, Translator } from '../types';
import { calendarDate, shiftDay } from '../utils/productivityModel';
import {
  ChecklistInput,
  NewChecklistField,
  SavedChecklistField,
  StatusField,
  TagsField,
  type TodoEditorChecklist,
} from './TodoEditorFields';
import { CloseIcon, DisclosureIcon } from './TodoIcons';

const PRIORITIES: Priority[] = ['low', 'medium', 'high'];
const MAX_TITLE = 100;
/** Limit of the comma-separated tag column on the server. */
const MAX_TAGS_LENGTH = 500;
const LOCAL_ERROR_KEYS = {
  title: 'todosRedesign.editor.titleRequired',
  date: 'todosWave.invalidDate',
  tags: 'todosWave.tagsLimit',
} as const;

function sameValues(a: TodoEditorValues, b: TodoEditorValues) {
  return (
    a.title === b.title &&
    a.description === b.description &&
    a.priority === b.priority &&
    a.dueDate === b.dueDate &&
    a.status === b.status &&
    a.tags.join('\u0000') === b.tags.join('\u0000')
  );
}

/**
 * Create and edit share one form. Create collects checklist items to add after the record exists;
 * edit changes the existing checklist immediately, while the other fields wait for Save.
 */
export function TodoEditorDialog({
  mode,
  open,
  theme,
  t,
  initial,
  knownTags,
  busy,
  error,
  meta,
  checklist,
  onClose,
  onSubmit,
  onDelete,
}: {
  mode: 'create' | 'edit';
  open: boolean;
  theme: 'light' | 'dark';
  t: Translator;
  initial: TodoEditorValues;
  knownTags: string[];
  busy: boolean;
  error: string;
  meta?: string;
  checklist?: TodoEditorChecklist;
  onClose: () => void;
  onSubmit: (values: TodoEditorValues, newChecklistItems: string[]) => void;
  onDelete?: () => void;
}) {
  const [values, setValues] = React.useState(initial);
  const [tagInput, setTagInput] = React.useState('');
  const [itemInput, setItemInput] = React.useState('');
  const [newItems, setNewItems] = React.useState<string[]>([]);
  const [more, setMore] = React.useState(false);
  const [localError, setLocalError] = React.useState<keyof typeof LOCAL_ERROR_KEYS | null>(null);
  const titleRef = React.useRef<HTMLInputElement>(null);
  const isEdit = mode === 'edit';
  const ids = isEdit ? 'todo-edit' : 'todo-create';

  React.useEffect(() => {
    if (!open) return;
    setValues(initial);
    setTagInput('');
    setItemInput('');
    setNewItems([]);
    setMore(false);
    setLocalError(null);
    // The initial values are captured when the dialog opens; later prop changes must not discard typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const update = (patch: Partial<TodoEditorValues>) => {
    setLocalError(null);
    setValues(prev => ({ ...prev, ...patch }));
  };
  /** The chosen tags plus whatever is still in the tag field. */
  const tagsWithInput = () => {
    const typed = tagInput.trim().replace(/^#/, '');
    return typed && !values.tags.includes(typed) ? [...values.tags, typed] : values.tags;
  };
  const commitTag = () => {
    const tags = tagsWithInput();
    if (tags !== values.tags) update({ tags });
    setTagInput('');
  };
  const today = localDayKey(new Date());
  const quickDates = [
    { key: 'today', label: t('todosRedesign.editor.today'), value: today },
    { key: 'tomorrow', label: t('todosRedesign.editor.tomorrow'), value: shiftDay(today, 1) },
    { key: 'nextWeek', label: t('todosRedesign.editor.nextWeek'), value: shiftDay(today, 7) },
  ];
  const dirty = !sameValues(values, initial);

  const submit = () => {
    if (busy) return;
    const tags = tagsWithInput();
    const title = values.title.trim();
    if (!title || title.length > MAX_TITLE) {
      setLocalError('title');
      titleRef.current?.focus();
      return;
    }
    if (values.dueDate && !calendarDate(values.dueDate)) {
      setLocalError('date');
      return;
    }
    if (tags.join(', ').length > MAX_TAGS_LENGTH) {
      setLocalError('tags');
      return;
    }
    const pendingItem = itemInput.trim();
    onSubmit(
      { ...values, title, description: values.description.trim(), tags },
      pendingItem ? [...newItems, pendingItem] : newItems,
    );
  };

  const addItem = async () => {
    const title = itemInput.trim();
    if (!title) return;
    if (!isEdit) {
      setNewItems(prev => [...prev, title]);
      setItemInput('');
      return;
    }
    if (checklist && (await checklist.onAdd(title))) setItemInput('');
  };

  const message = localError ? t(LOCAL_ERROR_KEYS[localError]) : error;

  return (
    <EnterpriseModal
      theme={theme}
      open={open}
      ariaLabel={t(isEdit ? 'todosRedesign.editor.editTitle' : 'todos.enterprise.createTitle')}
      busy={busy}
      onClose={() => {
        if (!busy) onClose();
      }}
      className="todos-modal todo-editor max-w-[600px]"
    >
      <form
        className="todo-editor-form"
        noValidate
        onSubmit={event => {
          event.preventDefault();
          submit();
        }}
        onKeyDown={event => {
          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            submit();
          }
        }}
      >
        <header className="todo-editor-head">
          <div>
            <h2>{t(isEdit ? 'todosRedesign.editor.editTitle' : 'todos.enterprise.createTitle')}</h2>
            <p>{isEdit ? meta : t('todosRedesign.editor.createSubtitle')}</p>
          </div>
          <button
            type="button"
            className="todos-icon"
            disabled={busy}
            aria-label={t('todos.detail.close')}
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </header>

        <fieldset disabled={busy} className="todo-editor-body">
          <div className="todo-editor-field">
            <div className="todo-editor-label-row">
              <label htmlFor={`${ids}-title`} className="todos-field-label">
                {t('todos.enterprise.title')}{' '}
                <span aria-hidden="true" className="todo-editor-required">
                  *
                </span>
              </label>
              <span className="todo-editor-count" aria-hidden="true">
                {values.title.length}/{MAX_TITLE}
              </span>
            </div>
            <input
              ref={titleRef}
              id={`${ids}-title`}
              required
              autoFocus
              maxLength={MAX_TITLE}
              aria-label={t('todos.enterprise.title')}
              aria-invalid={localError === 'title'}
              aria-describedby={message ? `${ids}-error` : undefined}
              value={values.title}
              placeholder={t('todosRedesign.editor.titlePlaceholder')}
              className="todo-editor-input todo-editor-title"
              onChange={event => update({ title: event.target.value })}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing && !event.ctrlKey && !event.metaKey) {
                  event.preventDefault();
                  submit();
                }
              }}
            />
          </div>

          <div className="todo-editor-field">
            <label htmlFor={`${ids}-description`} className="todos-field-label">
              {t('todos.enterprise.description')}
            </label>
            <textarea
              id={`${ids}-description`}
              aria-label={t('todos.enterprise.description')}
              rows={3}
              maxLength={2500}
              value={values.description}
              placeholder={t('todosRedesign.editor.descriptionPlaceholder')}
              className="todo-editor-input todo-editor-textarea"
              onChange={event => update({ description: event.target.value })}
            />
          </div>

          <div className="todo-editor-grid">
            <div className="todo-editor-field">
              <span className="todos-field-label" id={`${ids}-priority`}>
                {t('todos.detail.priority')}
              </span>
              <div role="radiogroup" aria-labelledby={`${ids}-priority`} className="todos-segment todos-segment-fill">
                {PRIORITIES.map(priority => (
                  <button
                    key={priority}
                    type="button"
                    role="radio"
                    aria-checked={values.priority === priority}
                    onClick={() => update({ priority })}
                  >
                    <span className="todos-priority-mark" data-priority={priority} aria-hidden="true" />
                    {t(`todos.priorityText.${priority}`)}
                  </button>
                ))}
              </div>
            </div>
            <div className="todo-editor-field">
              <label htmlFor={`${ids}-date`} className="todos-field-label">
                {t('todos.detail.dueDate')}
              </label>
              <DateInput
                id={`${ids}-date`}
                aria-label={t('todos.detail.dueDate')}
                value={values.dueDate}
                isClearable
                onChange={dueDate => update({ dueDate })}
                className="todo-editor-input todo-editor-date"
              />
              <div className="todo-editor-chips">
                {quickDates.map(option => (
                  <button
                    key={option.key}
                    type="button"
                    className="todos-chip todos-chip-sm"
                    aria-pressed={values.dueDate === option.value}
                    onClick={() => update({ dueDate: values.dueDate === option.value ? '' : option.value })}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <TagsField
            id={`${ids}-tags`}
            t={t}
            tags={values.tags}
            knownTags={knownTags}
            input={tagInput}
            onInputChange={setTagInput}
            onCommitInput={commitTag}
            onChange={tags => update({ tags })}
          />

          {isEdit ? (
            <>
              <StatusField
                id={`${ids}-status`}
                t={t}
                value={values.status}
                onChange={status => update({ status })}
                label={t('todos.detail.status')}
              />
              {checklist && (
                <SavedChecklistField t={t} checklist={checklist}>
                  <ChecklistInput
                    t={t}
                    value={itemInput}
                    onChange={setItemInput}
                    onAdd={addItem}
                    disabled={checklist.loading || checklist.busy}
                  />
                </SavedChecklistField>
              )}
            </>
          ) : (
            <div className="todo-editor-more">
              <button type="button" className="todos-link" aria-expanded={more} onClick={() => setMore(prev => !prev)}>
                <DisclosureIcon open={more} />
                {t('todos.productivity.advanced')}
              </button>
              {more && (
                <>
                  <StatusField
                    id={`${ids}-status`}
                    t={t}
                    value={values.status}
                    onChange={status => update({ status })}
                    label={t('todosRedesign.editor.initialStatus')}
                  />
                  <NewChecklistField
                    t={t}
                    titles={newItems}
                    onRemove={index => setNewItems(prev => prev.filter((_, position) => position !== index))}
                  >
                    <ChecklistInput t={t} value={itemInput} onChange={setItemInput} onAdd={addItem} />
                  </NewChecklistField>
                </>
              )}
            </div>
          )}

          {message && (
            <p id={`${ids}-error`} className="todos-form-error" role="alert">
              {message}
            </p>
          )}
        </fieldset>

        <footer className="todo-editor-foot">
          {isEdit && onDelete && (
            <button type="button" className="todos-button todos-button-danger" disabled={busy} onClick={onDelete}>
              {t('todosRedesign.editor.delete')}
            </button>
          )}
          <span className="todo-editor-hint" data-dirty={isEdit && dirty ? '' : undefined}>
            {isEdit
              ? t(dirty ? 'todosRedesign.editor.dirty' : 'todosRedesign.editor.clean')
              : t('todosRedesign.editor.shortcut')}
          </span>
          <button type="button" className="todos-button" disabled={busy} onClick={onClose}>
            {t('todos.detail.cancelEdit')}
          </button>
          <button type="submit" className="todos-button todos-button-primary" disabled={busy || (isEdit && !dirty)}>
            {busy ? t('todos.detail.saving') : t(isEdit ? 'todosRedesign.editor.save' : 'todosRedesign.editor.create')}
          </button>
        </footer>
      </form>
    </EnterpriseModal>
  );
}
