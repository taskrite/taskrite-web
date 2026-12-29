import { fireEvent, render, screen } from '@testing-library/react';

import { TaskBoardEmptyColumnState } from '../TaskBoardColumnBody';
import { TaskBoardColumnHeader } from '../TaskBoardColumnHeader';
import type { ProductColumn } from '@/features/task-management/types';

const column = {
  id: 1,
  productId: 1,
  columnName: 'todo',
  columnLabel: 'Todo',
  columnOrder: 1,
  icon: '',
  color: 'blue',
  status: 'todo',
  isDefault: true,
} satisfies ProductColumn;

describe('TaskBoardColumnHeader', () => {
  it('shows filtered task count beside total task count', () => {
    render(
      <TaskBoardColumnHeader
        column={column}
        taskCount={2}
        totalTaskCount={5}
        isFiltered
        storyPoints={8}
        isDragging={false}
        isMenuOpen={false}
        theme="light"
        locale="en"
        statusLabel="Todo"
        t={key => key}
        onDragStart={jest.fn()}
        onDragOver={jest.fn()}
        onDragEnter={jest.fn()}
        onDrop={jest.fn()}
        onToggleMenu={jest.fn()}
        onRename={jest.fn()}
        onDelete={jest.fn()}
      />,
    );

    expect(screen.getByText('2/5 · 8 SP')).toBeInTheDocument();
    expect(screen.queryByText('Custom')).not.toBeInTheDocument();
  });

  it('marks a custom column and shows its workflow, edit, WIP and delete actions in the menu', () => {
    const onToggleMenu = jest.fn();
    const onSetWipLimit = jest.fn();
    const onDelete = jest.fn();
    const custom = { ...column, columnLabel: 'QA', isDefault: false, status: 'review' as const };
    render(
      <TaskBoardColumnHeader
        column={custom}
        taskCount={3}
        totalTaskCount={3}
        isFiltered={false}
        storyPoints={5}
        isDragging={false}
        isMenuOpen
        theme="light"
        locale="en"
        statusLabel="Review"
        t={key => key}
        onDragStart={jest.fn()}
        onDragOver={jest.fn()}
        onDragEnter={jest.fn()}
        onDrop={jest.fn()}
        onToggleMenu={onToggleMenu}
        onRename={jest.fn()}
        onDelete={onDelete}
        onSetWipLimit={onSetWipLimit}
      />,
    );

    expect(screen.getByText('Custom')).toHaveAttribute('title', 'Custom column · workflow: Review');
    expect(screen.getByText('Review')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Set WIP limit…' }));
    expect(onSetWipLimit).toHaveBeenCalledWith(custom);
    fireEvent.click(screen.getByRole('button', { name: /Delete column…/ }));
    expect(onDelete).toHaveBeenCalledWith(custom);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Edit column…' }), { key: 'Escape' });
    expect(onToggleMenu).toHaveBeenCalledWith(custom.id);
  });
});

test('distinguishes a filtered empty column and runs its offered action', () => {
  const action = jest.fn();
  const result = render(
    <TaskBoardEmptyColumnState locale="en" onAction={action} actionLabel="Add task to this column" />,
  );
  expect(screen.getByText('No tasks in this column')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Add task to this column' }));
  expect(action).toHaveBeenCalledTimes(1);
  result.rerender(<TaskBoardEmptyColumnState locale="tr" filtered />);
  expect(screen.getByText('Bu sütunda eşleşen görev yok')).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
