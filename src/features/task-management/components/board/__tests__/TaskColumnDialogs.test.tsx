import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ProductColumn } from '../../../types';
import { TaskColumnDialogs, type TaskColumnDialogsProps } from '../TaskColumnDialogs';

const column = (id: number, columnLabel: string) => ({ id, columnLabel, status: 'todo' }) as ProductColumn;

function showDeleteDialog(columnIdWithHiddenTasks: number | null) {
  const handleDeleteColumn = jest.fn();
  const props = {
    locale: 'en',
    columns: [column(1, 'Ideas'), column(2, 'Doing')],
    tasksByColumn: {},
    selectedColumn: column(1, 'Ideas'),
    showDeleteColumnModal: true,
    columnIdWithHiddenTasks,
    handleDeleteColumn,
  } as unknown as TaskColumnDialogsProps;
  render(<TaskColumnDialogs {...props} />);
  fireEvent.submit(screen.getByRole('alertdialog'));
  return handleDeleteColumn;
}

test('a column without tasks is deleted without a target', () => {
  const handleDeleteColumn = showDeleteDialog(null);
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(handleDeleteColumn).toHaveBeenCalledWith(undefined);
});

test('a column with tasks that the board does not show offers a target', () => {
  const handleDeleteColumn = showDeleteDialog(1);
  expect(screen.getByRole('combobox')).toHaveValue('2');
  expect(screen.getByRole('alertdialog')).toHaveTextContent('tasks that the board does not show');
  expect(handleDeleteColumn).toHaveBeenCalledWith(2);
});
