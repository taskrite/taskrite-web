import React, { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import TaskEditorModal from '../TaskEditorModal';
import type { Task, ProductColumn, ProjectUserOption } from '@/features/task-management/types';
import type { SprintItem } from '@/features/task-management/api/taskData';

const column = {
  id: 1,
  productId: 1,
  columnName: 'todo',
  columnLabel: 'Planned',
  columnOrder: 0,
  icon: '',
  color: 'blue',
  status: 'todo',
  isDefault: true,
} satisfies ProductColumn;
const member = { type: 'USER', principalId: 10, userId: 2, name: 'Ada Lovelace', username: 'ada' } as ProjectUserOption;
const sprint = { id: 3, name: 'Sprint 3' } as SprintItem;
function setup(overrides: Partial<React.ComponentProps<typeof TaskEditorModal>> = {}) {
  const onSave = jest.fn(),
    onClose = jest.fn();
  let draft: Partial<Task> = {};
  function Harness() {
    const [formData, setFormData] = useState<Partial<Task>>({
      title: '',
      productColumnId: 1,
      priority: 'medium',
      sprintIds: [3],
      storyPoints: 1,
    });
    draft = formData;
    return (
      <TaskEditorModal
        editingTask={null}
        formData={formData}
        columns={[column]}
        selectedColumn={column}
        currentSprint={sprint}
        sprints={[sprint]}
        visibleAssignees={[member]}
        projectUsers={[member]}
        recommendedAssignees={[]}
        selectedAssigneeWorkload={null}
        selectedAssigneeRank={null}
        suggestedAssigneeGap={0}
        leastBusyAssignee={null}
        activeStoryPoint={formData.storyPoints ?? 1}
        isFormReady={Boolean(formData.title?.trim())}
        isSaving={false}
        createAnother={false}
        validationErrors={{}}
        theme="light"
        locale="en"
        t={key => key}
        descriptionRef={React.useRef(null)}
        parsePickerDate={value => (value ? new Date(`${value}T00:00:00`) : null)}
        formatPickerDate={date => (date ? date.toISOString().slice(0, 10) : '')}
        onClose={onClose}
        onSave={onSave}
        onCreateAnotherChange={jest.fn()}
        onFormDataChange={setFormData}
        {...overrides}
      />
    );
  }
  const view = render(<Harness />);
  return { ...view, onSave, onClose, draft: () => draft };
}
it('shows the core properties and Markdown editor without expanding an options panel', () => {
  const view = setup();
  expect(screen.getByLabelText('Column')).toHaveValue('1');
  expect(screen.getByLabelText('Sprint')).toHaveValue('3');
  expect(screen.getByLabelText('taskManagement.descLabelModal')).toBeVisible();
  expect(screen.getByRole('button', { name: 'taskManagement.createTask' })).toBeDisabled();
  fireEvent.change(screen.getByLabelText('taskManagement.titleLabel'), { target: { value: 'A new task' } });
  fireEvent.change(screen.getByLabelText('taskManagement.descLabelModal'), { target: { value: '**Details**' } });
  fireEvent.change(screen.getByLabelText('Sprint'), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: '5' }));
  expect(view.draft()).toMatchObject({
    title: 'A new task',
    description: '**Details**',
    sprintIds: [],
    storyPoints: 5,
  });
  expect(screen.queryByText('Users')).not.toBeInTheDocument();
});
it('searches and selects assignees with the keyboard without submitting or closing the form', () => {
  const view = setup();
  fireEvent.click(screen.getByLabelText(/taskManagement.assignedPersonLabel/));
  const search = screen.getByRole('textbox', { name: 'Search assignees' });
  fireEvent.change(search, { target: { value: 'ada' } });
  fireEvent.keyDown(search, { key: 'ArrowDown' });
  const option = screen.getByRole('button', { name: 'Ada Lovelace' });
  expect(option).toHaveFocus();
  fireEvent.click(option);
  expect(view.draft()).toMatchObject({
    assigneePrincipalId: 10,
    assigneeId: 2,
    assigneeType: 'USER',
    assignee: 'Ada Lovelace',
  });
  expect(view.onSave).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText(/taskManagement.assignedPersonLabel/));
  fireEvent.keyDown(screen.getByRole('textbox', { name: 'Search assignees' }), { key: 'Escape' });
  expect(screen.queryByRole('textbox', { name: 'Search assignees' })).not.toBeInTheDocument();
  expect(view.onClose).not.toHaveBeenCalled();
});
it('keeps the calendar in the dialog focus boundary and closes it before the task dialog', () => {
  const view = setup();
  const input = screen.getByLabelText('taskManagement.dueDateLabelModal');
  fireEvent.focus(input);
  const calendar = screen.getAllByRole('dialog').find(item => item.getAttribute('aria-modal') === 'false')!;
  expect(screen.getByRole('dialog', { name: 'taskManagement.createTask' })).toContainElement(calendar);
  const day = within(calendar)
    .getAllByRole('button')
    .find(button => button.textContent === '15')!;
  fireEvent.click(day);
  expect(view.draft().dueDate).toBeTruthy();
  fireEvent.focus(input);
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(view.onClose).not.toHaveBeenCalled();
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
});
it('links validation errors and keeps entered values while editing', () => {
  const view = setup({ validationErrors: { title: 'A title is required' } });
  expect(screen.getByLabelText('taskManagement.titleLabel')).toHaveAccessibleDescription('A title is required');
  fireEvent.change(screen.getByLabelText('taskManagement.titleLabel'), { target: { value: 'Keep this draft' } });
  fireEvent.keyDown(screen.getByLabelText('taskManagement.titleLabel'), { key: 'Enter' });
  expect(view.onSave).not.toHaveBeenCalled();
  expect(view.draft().title).toBe('Keep this draft');
});
it('blocks save and every dismissal path while a request is in flight', () => {
  const view = setup({ isSaving: true, isFormReady: true });
  expect(screen.getByRole('button', { name: 'Saving...' })).toBeDisabled();
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Close' }));
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Enter', ctrlKey: true });
  expect(view.onClose).not.toHaveBeenCalled();
  expect(view.onSave).not.toHaveBeenCalled();
});
it('restores focus to the opener after dismissal', () => {
  const opener = document.createElement('button');
  document.body.appendChild(opener);
  opener.focus();
  const view = setup();
  view.unmount();
  expect(opener).toHaveFocus();
  opener.remove();
});

it('submits without an assignee and clears a previous selection completely', () => {
  const view = setup();
  fireEvent.change(screen.getByLabelText('taskManagement.titleLabel'), { target: { value: 'Available work' } });
  expect(screen.getByRole('button', { name: 'taskManagement.createTask' })).toBeEnabled();
  expect(screen.getByText('Unassigned')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'taskManagement.createTask' }));
  expect(view.onSave).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByLabelText(/taskManagement.assignedPersonLabel/));
  fireEvent.click(screen.getByRole('button', { name: 'Ada Lovelace' }));
  fireEvent.click(screen.getByLabelText(/taskManagement.assignedPersonLabel/));
  fireEvent.click(screen.getByRole('button', { name: 'Unassign' }));
  expect(view.draft()).toMatchObject({
    assignee: '',
    assigneePrincipalId: undefined,
    assigneeId: undefined,
    assigneeUserId: null,
    assigneeType: null,
  });
  expect(screen.getByRole('button', { name: 'taskManagement.createTask' })).toBeEnabled();
});

it('submits a completed draft with the explicit shortcut and keeps create-another available', () => {
  const onCreateAnotherChange = jest.fn();
  const view = setup({ onCreateAnotherChange });
  fireEvent.change(screen.getByLabelText('taskManagement.titleLabel'), { target: { value: 'Ship this' } });
  fireEvent.click(screen.getByLabelText(/taskManagement.assignedPersonLabel/));
  fireEvent.click(screen.getByRole('button', { name: 'Ada Lovelace' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Create another' }));
  expect(onCreateAnotherChange).toHaveBeenCalledWith(true);
  fireEvent.keyDown(screen.getByLabelText('taskManagement.titleLabel'), { key: 'Enter', ctrlKey: true });
  expect(view.onSave).toHaveBeenCalledTimes(1);
});
it('preserves Markdown formatting and exposes translated controls in dark mode', () => {
  setup({ theme: 'dark', locale: 'tr' });
  const description = screen.getByLabelText('taskManagement.descLabelModal');
  fireEvent.change(description, { target: { value: 'Details' } });
  (description as HTMLTextAreaElement).setSelectionRange(0, 7);
  fireEvent.click(screen.getByRole('button', { name: 'Kal\u0131n' }));
  expect(description).toHaveValue('**Details**');
  expect(screen.getByLabelText('Sütun')).toBeVisible();
});
it('puts the work type first and swaps the description outline without acceptance criteria', () => {
  const view = setup();
  const types = within(screen.getByRole('radiogroup', { name: /taskPlanning.typeLabel/ }));
  expect(screen.queryByLabelText('taskPlanning.acceptanceCriteria')).not.toBeInTheDocument();
  fireEvent.click(types.getByRole('radio', { name: 'Bug' }));
  expect(types.getByRole('radio', { name: 'Bug' })).toHaveAttribute('aria-checked', 'true');
  expect(view.draft()).toMatchObject({ taskType: 'bug', priority: 'high' });
  expect(view.draft().description).toContain('## Steps to reproduce');
  fireEvent.click(types.getByRole('radio', { name: 'Story' }));
  expect(view.draft().description).toContain('## Goal');
  expect(view.draft().description).not.toContain('Steps to reproduce');
  expect(screen.queryByLabelText('taskPlanning.acceptanceCriteria')).not.toBeInTheDocument();
});
it('picks the priority with signal-bar radios', () => {
  const view = setup();
  const priorities = within(screen.getByRole('radiogroup', { name: 'taskManagement.priorityLabel' }));
  expect(priorities.getAllByRole('radio').map(radio => radio.textContent)).toEqual([
    'Low',
    'Medium',
    'High',
    'Critical',
  ]);
  expect(priorities.getByRole('radio', { name: 'Medium' })).toHaveAttribute('aria-checked', 'true');
  fireEvent.click(priorities.getByRole('radio', { name: 'Critical' }));
  expect(view.draft().priority).toBe('critical');
});
it('offers no work types when editing an existing task', () => {
  setup({ editingTask: { id: 4, title: 'Old' } as Task });
  expect(screen.queryByRole('radiogroup', { name: /taskPlanning.typeLabel/ })).not.toBeInTheDocument();
});
