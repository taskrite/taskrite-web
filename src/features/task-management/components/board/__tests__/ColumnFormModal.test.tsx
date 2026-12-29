import { fireEvent, render, screen, within } from '@testing-library/react';
import ColumnFormModal, { ColumnDeleteDialog, EditColumnModal, type ColumnFormValue } from '../ColumnFormModal';
import type { ProductColumn } from '@/features/task-management/types';

const statusOptions = [
  { value: 'todo' as const, label: 'To do', hint: 'Planned work' },
  { value: 'inprogress' as const, label: 'In progress', hint: 'Work being done' },
  { value: 'review' as const, label: 'Review', hint: 'Waiting for approval' },
  { value: 'done' as const, label: 'Done', hint: 'Finished work' },
];
const colorOptions = [
  { name: 'blue', label: 'Neutral' },
  { name: 'cyan', label: 'Info' },
];
const flows = () => within(screen.getByRole('radiogroup', { name: 'Workflow status' }));
const icons = () => within(screen.getByRole('radiogroup', { name: 'Icon' }));
const column: ProductColumn = {
  id: 7,
  productId: 1,
  columnName: 'qa',
  columnLabel: 'QA',
  columnOrder: 3,
  icon: '\u{1F440}',
  color: 'cyan',
  status: 'review',
  isDefault: false,
};

describe('ColumnFormModal', () => {
  it('adds a column: name is required, status, color and icon are picked and the preview follows', () => {
    const onChange = jest.fn();
    const onSave = jest.fn();
    const value: ColumnFormValue = { columnLabel: '', icon: 'note', color: 'blue', status: 'todo' };
    const view = render(
      <ColumnFormModal
        mode="new"
        value={value}
        statusOptions={statusOptions}
        colorOptions={colorOptions}
        locale="en"
        onChange={onChange}
        onClose={jest.fn()}
        onSave={onSave}
      />,
    );

    expect(screen.getByRole('dialog', { name: 'New column' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add column' })).toBeDisabled();
    fireEvent.click(flows().getByRole('radio', { name: /^Review/ }));
    expect(onChange).toHaveBeenLastCalledWith({ ...value, status: 'review' });
    fireEvent.click(screen.getByRole('radio', { name: 'Info' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...value, color: 'cyan' });
    fireEvent.click(icons().getByRole('radio', { name: 'Release' }));
    expect(onChange).toHaveBeenLastCalledWith({ ...value, icon: 'rocket' });

    view.rerender(
      <ColumnFormModal
        mode="new"
        value={{ ...value, columnLabel: 'Client sign-off' }}
        statusOptions={statusOptions}
        colorOptions={colorOptions}
        locale="en"
        onChange={onChange}
        onClose={jest.fn()}
        onSave={onSave}
      />,
    );
    expect(screen.getByText('Client sign-off')).toBeInTheDocument();
    expect(screen.getByText('Workflow: To do')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add column' }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('edits a column: old emoji icons show as line icons, a status change warns, and icon and color are saved', () => {
    const onSave = jest.fn();
    const onStatusChange = jest.fn();
    const view = render(
      <EditColumnModal
        column={column}
        name="QA"
        status="review"
        taskCount={2}
        storyPoints={5}
        statusOptions={statusOptions}
        colorOptions={colorOptions}
        locale="en"
        onNameChange={jest.fn()}
        onStatusChange={onStatusChange}
        onClose={jest.fn()}
        onSave={onSave}
      />,
    );

    expect(screen.getByText('QA · Custom column · 2 tasks')).toBeInTheDocument();
    expect(flows().getByRole('radio', { name: /^Review/ })).toHaveAttribute('aria-checked', 'true');
    expect(icons().getByRole('radio', { name: 'Review' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    fireEvent.click(flows().getByRole('radio', { name: /^Done/ }));
    expect(onStatusChange).toHaveBeenCalledWith('done');

    view.rerender(
      <EditColumnModal
        column={column}
        name="QA"
        status="done"
        taskCount={2}
        storyPoints={5}
        statusOptions={statusOptions}
        colorOptions={colorOptions}
        locale="en"
        onNameChange={jest.fn()}
        onStatusChange={onStatusChange}
        onClose={jest.fn()}
        onSave={onSave}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent(
      'The status changes from “Review” to “Done”. The 2 tasks in this column count as the new status once you save.',
    );
    fireEvent.click(icons().getByRole('radio', { name: 'Goal' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Neutral' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(onSave).toHaveBeenCalledWith({ icon: 'target', color: 'blue' });
  });
});

describe('ColumnDeleteDialog', () => {
  it('asks where the tasks go before deleting a column that has tasks', () => {
    const onConfirm = jest.fn();
    const onDestinationChange = jest.fn();
    const destinations = [
      { ...column, id: 1, columnLabel: 'To do' },
      { ...column, id: 2, columnLabel: 'Done' },
    ];
    render(
      <ColumnDeleteDialog
        column={column}
        taskCount={3}
        destinations={destinations}
        destinationId={1}
        locale="en"
        onDestinationChange={onDestinationChange}
        onCancel={jest.fn()}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByRole('alertdialog', { name: 'Delete the “QA” column?' })).toHaveAccessibleDescription(
      /This column has 3 tasks/,
    );
    fireEvent.change(screen.getByLabelText('Move tasks to'), { target: { value: '2' } });
    expect(onDestinationChange).toHaveBeenCalledWith(2);
    fireEvent.click(screen.getByRole('button', { name: 'Move tasks and delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('deletes an empty column without a destination and blocks when no destination exists', () => {
    const view = render(
      <ColumnDeleteDialog
        column={column}
        taskCount={0}
        destinations={[]}
        destinationId={null}
        locale="en"
        onDestinationChange={jest.fn()}
        onCancel={jest.fn()}
        onConfirm={jest.fn()}
      />,
    );
    expect(screen.queryByLabelText('Move tasks to')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete column' })).toBeEnabled();

    view.rerender(
      <ColumnDeleteDialog
        column={column}
        taskCount={2}
        destinations={[]}
        destinationId={null}
        locale="en"
        onDestinationChange={jest.fn()}
        onCancel={jest.fn()}
        onConfirm={jest.fn()}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('There is no other column to move the tasks to');
    expect(screen.getByRole('button', { name: 'Move tasks and delete' })).toBeDisabled();
  });
});
