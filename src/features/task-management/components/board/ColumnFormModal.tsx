import React from 'react';
import { translate } from '@/i18n';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import {
  COLUMN_ICON_OPTIONS,
  COLUMN_ICON_PATHS,
  columnAccentColor,
  normalizeColumnIcon,
} from '../../utils/taskDisplay';
import type { ProductColumn } from '../../types';

export type ColumnStatus = ProductColumn['status'];
export type ColumnFormValue = { columnLabel: string; icon: string; color: string; status: ColumnStatus };
export type ColumnStatusChoice = { value: ColumnStatus; label: string; hint: string };
export type ColumnColorChoice = { name: string; label: string };

/** Line icon for a column; old emoji values are drawn with the matching line icon. */
function ColumnIcon({
  icon,
  size = 16,
  strokeWidth = 2,
}: {
  icon?: string | null;
  size?: number;
  strokeWidth?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={COLUMN_ICON_PATHS[normalizeColumnIcon(icon)]} />
    </svg>
  );
}

type ColumnFormModalProps = {
  mode: 'new' | 'edit';
  value: ColumnFormValue;
  statusOptions: ColumnStatusChoice[];
  colorOptions: ColumnColorChoice[];
  locale: string;
  /** Edit only: the column as saved, its task count and story points. */
  column?: ProductColumn | null;
  taskCount?: number;
  storyPoints?: number;
  onChange: (next: ColumnFormValue) => void;
  onClose: () => void;
  onSave: () => void;
};

/** One form for adding and editing a board column: name, workflow status, color, icon and a live preview. */
export default function ColumnFormModal({
  mode,
  value,
  statusOptions,
  colorOptions,
  locale,
  column,
  taskCount = 0,
  storyPoints = 0,
  onChange,
  onClose,
  onSave,
}: ColumnFormModalProps) {
  const ref = React.useRef<HTMLFormElement | null>(null);
  useDialogFocus(true, ref, onClose);
  const titleId = React.useId();
  const tf = (key: string, params?: Record<string, string | number>) =>
    translate(locale, `taskWorkspace.columnForm.${key}`, params);
  const editing = mode === 'edit';
  const isCustom = editing ? column?.isDefault === false : true;
  const statusLabel = (status: ColumnStatus) => statusOptions.find(option => option.value === status)?.label ?? status;
  const selectedColor = colorOptions.find(option => option.name === value.color) ?? colorOptions[0];
  const accent = columnAccentColor(value.color);
  const iconKey = normalizeColumnIcon(value.icon);
  const statusChanged = editing && column != null && column.status !== value.status && taskCount > 0;
  const canSave = value.columnLabel.trim().length > 0;
  const previewName = value.columnLabel.trim() || tf('name');

  return (
    <div
      role="presentation"
      className="task-column-dialog-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="task-column-form"
        onSubmit={event => {
          event.preventDefault();
          if (canSave) onSave();
        }}
      >
        <header className="task-column-form-header">
          <div className="min-w-0">
            <h2 id={titleId}>{editing ? tf('editTitle') : tf('newTitle')}</h2>
            <p>
              {editing && column
                ? tf('editSubtitle', {
                    name: column.columnLabel,
                    kind: isCustom ? tf('customKind') : tf('defaultKind'),
                    count: taskCount,
                  })
                : tf('newSubtitle')}
            </p>
          </div>
          <button
            type="button"
            className="task-column-form-close"
            aria-label={translate(locale, 'ui.columnDialog.close')}
            onClick={onClose}
          >
            <svg
              aria-hidden="true"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <div className="task-column-form-body">
          <label className="task-column-form-field">
            <span>
              {tf('name')}{' '}
              <span className="task-column-form-required" aria-hidden="true">
                *
              </span>
            </span>
            <input
              type="text"
              required
              autoFocus
              maxLength={80}
              value={value.columnLabel}
              onChange={event => onChange({ ...value, columnLabel: event.target.value })}
            />
          </label>

          <fieldset className="task-column-form-fieldset">
            <legend>
              {tf('workflow')}{' '}
              <span className="task-column-form-required" aria-hidden="true">
                *
              </span>
            </legend>
            <div role="radiogroup" aria-label={tf('workflow')} className="task-column-form-flows">
              {statusOptions.map(option => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={value.status === option.value}
                  data-status={option.value}
                  onClick={() => onChange({ ...value, status: option.value })}
                >
                  <span className="task-column-form-flow-label">
                    <span aria-hidden="true" className="task-column-form-flow-dot" />
                    {option.label}
                  </span>
                  <span className="task-column-form-flow-hint">{option.hint}</span>
                </button>
              ))}
            </div>
            <p className="task-column-form-hint">{tf('workflowHint')}</p>
            {statusChanged && column && (
              <div role="status" className="task-column-form-warning">
                <svg
                  aria-hidden="true"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                >
                  <path d="M12 9v4M12 17h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
                </svg>
                <span>
                  {tf('statusChange', {
                    from: statusLabel(column.status),
                    to: statusLabel(value.status),
                    count: taskCount,
                  })}
                </span>
              </div>
            )}
          </fieldset>

          <div className="task-column-form-appearance">
            <fieldset className="task-column-form-fieldset">
              <legend>{tf('color')}</legend>
              <div role="radiogroup" aria-label={tf('color')} className="task-column-form-colors">
                {colorOptions.map(option => (
                  <button
                    key={option.name}
                    type="button"
                    role="radio"
                    aria-checked={value.color === option.name}
                    aria-label={option.label}
                    title={option.label}
                    style={{ background: columnAccentColor(option.name) }}
                    onClick={() => onChange({ ...value, color: option.name })}
                  />
                ))}
              </div>
              <p className="task-column-form-hint">{tf('selectedColor', { name: selectedColor?.label ?? '' })}</p>
            </fieldset>
            <fieldset className="task-column-form-fieldset">
              <legend>{tf('icon')}</legend>
              <div role="radiogroup" aria-label={tf('icon')} className="task-column-form-icons">
                {COLUMN_ICON_OPTIONS.map(key => (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={iconKey === key}
                    aria-label={tf(`icons.${key}`)}
                    title={tf(`icons.${key}`)}
                    onClick={() => onChange({ ...value, icon: key })}
                  >
                    <ColumnIcon icon={key} />
                  </button>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="task-column-form-preview-wrap">
            <span className="task-column-form-label">{tf('preview')}</span>
            <div className="task-column-form-preview" style={{ borderTopColor: accent }}>
              <span style={{ color: accent }} className="inline-flex">
                <ColumnIcon icon={iconKey} size={14} strokeWidth={2.2} />
              </span>
              <strong>{previewName}</strong>
              {isCustom && (
                <span className="task-column-custom">{translate(locale, 'taskWorkspace.customColumn')}</span>
              )}
              <span className="task-column-metrics">
                {taskCount} · {translate(locale, 'taskWorkspace.columnPoints', { count: storyPoints })}
              </span>
              <span className="task-column-form-preview-flow">
                {tf('workflowShort', { status: statusLabel(value.status) })}
              </span>
            </div>
          </div>
        </div>

        <footer className="task-column-form-footer">
          <span>{editing ? tf('editNote') : tf('newNote')}</span>
          <button type="button" className="task-column-form-button" onClick={onClose}>
            {tf('cancel')}
          </button>
          <button type="submit" className="task-column-form-button" data-primary disabled={!canSave}>
            {editing ? tf('save') : tf('create')}
          </button>
        </footer>
      </form>
    </div>
  );
}

type EditColumnModalProps = Omit<ColumnFormModalProps, 'mode' | 'value' | 'onChange' | 'onSave' | 'column'> & {
  column: ProductColumn;
  name: string;
  status: ColumnStatus;
  onNameChange: (name: string) => void;
  onStatusChange: (status: ColumnStatus) => void;
  onSave: (appearance: { icon: string; color: string }) => void;
};

/** The edit form: name and status live in the page state, icon and color start from the column and are sent on save. */
export function EditColumnModal({
  column,
  name,
  status,
  onNameChange,
  onStatusChange,
  onSave,
  ...rest
}: EditColumnModalProps) {
  const [appearance, setAppearance] = React.useState<{ icon: string; color: string }>(() => ({
    icon: normalizeColumnIcon(column.icon),
    color: column.color || 'blue',
  }));
  return (
    <ColumnFormModal
      {...rest}
      mode="edit"
      column={column}
      value={{ columnLabel: name, status, ...appearance }}
      onChange={next => {
        if (next.columnLabel !== name) onNameChange(next.columnLabel);
        if (next.status !== status) onStatusChange(next.status);
        setAppearance({ icon: next.icon, color: next.color });
      }}
      onSave={() => onSave(appearance)}
    />
  );
}

type ColumnDeleteDialogProps = {
  column: ProductColumn;
  taskCount: number;
  /** The column holds tasks beyond `taskCount` that the board does not show. */
  hasHiddenTasks?: boolean;
  destinations: ProductColumn[];
  destinationId: number | null;
  locale: string;
  onDestinationChange: (id: number | null) => void;
  onCancel: () => void;
  onConfirm: () => void;
};

/** Delete confirmation: a column with tasks asks where they go first, defaulting to the board's first other column. */
export function ColumnDeleteDialog({
  column,
  taskCount,
  hasHiddenTasks = false,
  destinations,
  destinationId,
  locale,
  onDestinationChange,
  onCancel,
  onConfirm,
}: ColumnDeleteDialogProps) {
  const ref = React.useRef<HTMLFormElement | null>(null);
  useDialogFocus(true, ref, onCancel);
  const titleId = React.useId();
  const bodyId = React.useId();
  const selectId = React.useId();
  const tf = (key: string, params?: Record<string, string | number>) =>
    translate(locale, `taskWorkspace.columnForm.${key}`, params);
  const hasTasks = taskCount > 0 || hasHiddenTasks;
  const message = hasHiddenTasks ? 'deleteWithHiddenTasks' : hasTasks ? 'deleteWithTasks' : 'deleteEmpty';
  const blocked = hasTasks && !destinationId;

  return (
    <div
      role="presentation"
      className="task-column-dialog-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <form
        ref={ref}
        tabIndex={-1}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="task-column-delete"
        onSubmit={event => {
          event.preventDefault();
          if (!blocked) onConfirm();
        }}
      >
        <div className="task-column-delete-body">
          <span aria-hidden="true" className="task-column-delete-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
            </svg>
          </span>
          <div className="min-w-0">
            <h2 id={titleId}>{tf('deleteTitle', { name: column.columnLabel })}</h2>
            <p id={bodyId}>{tf(message, { count: taskCount })}</p>
          </div>
        </div>
        {hasTasks && (
          <div className="task-column-delete-destination">
            <label htmlFor={selectId}>{tf('moveTasks')}</label>
            {destinations.length > 0 ? (
              <select
                id={selectId}
                value={destinationId ?? ''}
                onChange={event => onDestinationChange(event.target.value ? Number(event.target.value) : null)}
              >
                {destinations.map(option => (
                  <option key={option.id} value={option.id}>
                    {option.columnLabel}
                  </option>
                ))}
              </select>
            ) : (
              <p role="status" className="task-column-form-warning">
                {tf('noDestination')}
              </p>
            )}
            {destinations.length > 0 && <span className="task-column-form-hint">{tf('defaultDestination')}</span>}
          </div>
        )}
        <footer className="task-column-delete-footer">
          <button type="button" className="task-column-form-button" onClick={onCancel}>
            {tf('keep')}
          </button>
          <button type="submit" className="task-column-form-button" data-danger disabled={blocked}>
            {hasTasks ? tf('moveAndDelete') : tf('deleteOnly')}
          </button>
        </footer>
      </form>
    </div>
  );
}
