import React from 'react';
import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions } from '@headlessui/react';
import type { CalendarTaskItem, ThemeMode } from '../types';
import type { CalendarCopy } from '../utils/copy';

/** Links a plan to one of the tasks loaded for the current period. */
export default function RelatedTaskPicker({
  theme,
  copy,
  tasks,
  value,
  onChange,
  disabled,
}: {
  theme: ThemeMode;
  copy: CalendarCopy;
  tasks: CalendarTaskItem[];
  value: number | null;
  onChange: (taskId: number | null) => void;
  disabled: boolean;
}) {
  const [search, setSearch] = React.useState('');
  const fold = (text: string) => text.toLocaleLowerCase(copy.localeCode);
  const matches = tasks.filter(task => fold(task.title).includes(fold(search)));
  // A linked task outside the loaded period has no title here; show its number instead.
  const taskTitle = (id: number | null) =>
    tasks.find(task => task.id === id)?.title || (id ? `${copy.currentRelatedTask} #${id}` : copy.noRelatedTask);

  return (
    <div className="calendar-task-picker">
      <label htmlFor="plan-related-task">{copy.formRelatedTask}</label>
      <Combobox value={value} onChange={onChange} onClose={() => setSearch('')} disabled={disabled}>
        <ComboboxInput
          id="plan-related-task"
          aria-label={copy.formRelatedTask}
          placeholder={copy.searchTasks}
          displayValue={taskTitle}
          onChange={event => setSearch(event.target.value)}
        />
        <ComboboxOptions
          modal={false}
          anchor={{ to: 'bottom start', gap: 6, padding: 12 }}
          portal
          className={`calendar-workspace calendar-picker-options ${theme === 'dark' ? 'calendar-dark' : ''}`}
        >
          <ComboboxOption value={null} className="calendar-picker-option">
            {copy.noRelatedTask}
          </ComboboxOption>
          {matches.map(task => (
            <ComboboxOption key={task.id} value={task.id} className="calendar-picker-option">
              {task.title}
            </ComboboxOption>
          ))}
          {search && matches.length === 0 && <p className="calendar-picker-empty">{copy.noTasksFound}</p>}
        </ComboboxOptions>
      </Combobox>
    </div>
  );
}
