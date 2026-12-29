import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { EpicChildrenPanel } from '../EpicChildrenPanel';
import { createTask, fetchTaskSummariesForProduct } from '@/features/task-management/api/taskApi';

jest.mock('@/features/task-management/api/taskApi', () => ({
  createTask: jest.fn(),
  fetchTaskSummariesForProduct: jest.fn(),
}));
jest.mock('@/features/task-management/hooks/useProductColumns', () => ({
  useProductColumns: () => ({
    columns: [
      {
        id: 5,
        productId: 1,
        columnName: 'todo',
        columnLabel: 'To do',
        columnOrder: 1,
        status: 'todo',
        isDefault: true,
      },
      { id: 7, productId: 1, columnName: 'done', columnLabel: 'Done', columnOrder: 2, status: 'done' },
    ],
    columnLoadState: 'ready',
  }),
}));

const epic = { id: 10, productId: 1, title: 'Payments' };
const tasks = [
  { id: 10, productId: 1, title: 'Payments', taskType: 'epic', productColumnId: 5, status: 'todo', priority: 'medium' },
  {
    id: 1,
    productId: 1,
    title: 'Card form',
    parentTaskId: 10,
    productColumnId: 7,
    storyPoints: 3,
    status: 'todo',
    priority: 'medium',
  },
  {
    id: 2,
    productId: 1,
    title: 'Refunds',
    parentTaskId: 10,
    productColumnId: 5,
    storyPoints: 5,
    status: 'todo',
    priority: 'medium',
  },
  {
    id: 3,
    productId: 1,
    title: 'Other work',
    parentTaskId: null,
    productColumnId: 5,
    status: 'todo',
    priority: 'medium',
  },
];

const renderPanel = (canEdit = true) =>
  render(
    <>
      <EpicChildrenPanel epic={epic} locale="en" canEdit={canEdit} />
    </>,
  );

test('shows the epic work with progress by story points', async () => {
  jest.mocked(fetchTaskSummariesForProduct).mockResolvedValue(tasks as never);
  renderPanel();
  expect(await screen.findByText(/Card form/)).toBeInTheDocument();
  expect(screen.getByText(/Refunds/)).toBeInTheDocument();
  expect(screen.queryByText(/Other work/)).not.toBeInTheDocument();
  expect(screen.getByRole('progressbar')).toHaveAttribute('value', '38');
  expect(screen.getAllByRole('link')[0]).toHaveTextContent('Refunds');
});

test('adds a task to the epic and reloads the list', async () => {
  jest.mocked(fetchTaskSummariesForProduct).mockResolvedValue(tasks as never);
  jest.mocked(createTask).mockResolvedValue({ id: 99 } as never);
  renderPanel();
  await screen.findByText(/Card form/);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '  Invoices  ' } });
  fireEvent.click(screen.getByRole('button'));
  await waitFor(() =>
    expect(createTask).toHaveBeenCalledWith(
      expect.objectContaining({
        productId: 1,
        title: 'Invoices',
        parentTaskId: 10,
        taskType: 'task',
        sprintIds: [],
        productColumnId: 5,
      }),
    ),
  );
  await waitFor(() => expect(fetchTaskSummariesForProduct).toHaveBeenCalledTimes(2));
  expect(screen.getByRole('textbox')).toHaveValue('');
});

test('hides the add form for read-only users and reports load failures', async () => {
  jest.mocked(fetchTaskSummariesForProduct).mockRejectedValue(new Error('offline'));
  renderPanel(false);
  expect(await screen.findByRole('alert')).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});
