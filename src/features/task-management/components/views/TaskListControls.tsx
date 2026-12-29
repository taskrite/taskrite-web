import React from 'react';
import { getT, translateFor } from '@/i18n';
import type { ProductColumn } from '../../types';
import type { TaskListGroupBy } from '../../utils/taskListRows';
import { offeredListFields, type OptionalTaskListField, type TaskListField } from './taskListFields';

type TaskListControlsProps = {
  isTurkish: boolean;
  columns: ProductColumn[];
  getColumnStatusLabel: (status: ProductColumn['status']) => string;
  groupBy: TaskListGroupBy;
  onGroupByChange: (groupBy: TaskListGroupBy) => void;
  hidden: OptionalTaskListField[];
  onHiddenChange: (fields: OptionalTaskListField[]) => void;
};

/** "Group by" and the column picker; shown in the page's filter row like the design, or above the table when used alone. */
export function TaskListControls({
  isTurkish,
  columns,
  getColumnStatusLabel,
  groupBy,
  onGroupByChange,
  hidden,
  onHiddenChange,
}: TaskListControlsProps) {
  const t = getT(isTurkish ? 'tr' : 'en');
  const label = (field: TaskListField) => t(`taskWorkspace.listColumns.${field}`);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const settingsId = React.useId();
  const settingsRef = React.useRef<HTMLDivElement>(null);
  const settingsTrigger = React.useRef<HTMLButtonElement>(null);
  const offeredFields = offeredListFields(columns, isTurkish, getColumnStatusLabel);
  React.useEffect(() => {
    if (!settingsOpen) return;
    const dismiss = (event: PointerEvent) => {
      if (!settingsRef.current?.contains(event.target as Node)) setSettingsOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [settingsOpen]);
  const toggleField = (field: OptionalTaskListField) => {
    onHiddenChange(hidden.includes(field) ? hidden.filter(key => key !== field) : [...hidden, field]);
  };
  return (
    <>
      <label className="task-filter-trigger task-list-group-by">
        <span>{translateFor(isTurkish, 'ui.taskListView.group')}</span>
        <select value={groupBy} onChange={event => onGroupByChange(event.target.value as TaskListGroupBy)}>
          <option value="none">{translateFor(isTurkish, 'ui.taskListView.none')}</option>
          <option value="column">{label('column')}</option>
          <option value="priority">{label('priority')}</option>
          <option value="assignee">{label('assignee')}</option>
        </select>
      </label>
      <div
        className="task-list-settings"
        ref={settingsRef}
        onKeyDown={event => {
          if (event.key !== 'Escape' || !settingsOpen) return;
          event.stopPropagation();
          setSettingsOpen(false);
          settingsTrigger.current?.focus();
        }}
      >
        <button
          type="button"
          className="task-filter-trigger task-list-control"
          ref={settingsTrigger}
          aria-expanded={settingsOpen}
          aria-controls={settingsOpen ? settingsId : undefined}
          onClick={() => setSettingsOpen(value => !value)}
        >
          {t('taskWorkspace.columns')} <span aria-hidden="true">▾</span>
        </button>
        {settingsOpen && (
          <fieldset id={settingsId} className="task-columns-panel">
            <legend className="sr-only">{t('taskWorkspace.columns')}</legend>
            {offeredFields.map(({ key }) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={key === 'title' || !hidden.includes(key)}
                  disabled={key === 'title'}
                  onChange={() => {
                    if (key !== 'title') toggleField(key);
                  }}
                />
                <span>{label(key)}</span>
                {key === 'title' && <small>{t('taskWorkspace.required')}</small>}
              </label>
            ))}
            <button className="task-filter-trigger task-list-control" type="button" onClick={() => onHiddenChange([])}>
              {t('taskWorkspace.reset')}
            </button>
          </fieldset>
        )}
      </div>
    </>
  );
}
