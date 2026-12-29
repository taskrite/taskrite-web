import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate }));
import { QuickTaskDialog } from '../QuickTaskDialog';
import { createTask } from '@/features/task-management/api/taskApi';

const mockAddNotification = jest.fn();
jest.mock('@/context/NotificationContext', () => ({
  useNotification: () => ({ addNotification: mockAddNotification }),
}));
jest.mock('@/features/task-management/api/taskApi', () => ({ createTask: jest.fn() }));
jest.mock('@/features/task-management/hooks/useProductColumns', () => ({
  useProductColumns: () => ({
    columns: [
      { id: 7, productId: 1, columnName: 'done', columnLabel: 'Done', columnOrder: 2, status: 'done' },
      {
        id: 5,
        productId: 1,
        columnName: 'todo',
        columnLabel: 'To do',
        columnOrder: 1,
        status: 'todo',
        isDefault: true,
      },
    ],
    columnLoadState: 'ready',
  }),
}));
jest.mock('@/features/task-management/api/taskData', () => ({
  fetchSprintsForProduct: () =>
    Promise.resolve({
      items: [
        { id: 3, name: 'Sprint 2', status: 'active' },
        { id: 4, name: 'Sprint 3', status: 'planned' },
      ],
    }),
}));

const renderDialog = (onClose = jest.fn()) => {
  render(<QuickTaskDialog productId={1} locale="en" onClose={onClose} />);
  return onClose;
};

beforeEach(() => {
  jest.mocked(createTask).mockReset();
  mockAddNotification.mockReset();
});

test('creates the task in the default column of the active sprint and stays on the page', async () => {
  jest.mocked(createTask).mockResolvedValue({ id: 42 });
  const onClose = renderDialog();
  await screen.findByRole('option', { name: 'Sprint 2' });
  fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), { target: { value: '  Renew SSL certificate  ' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Priority' }), { target: { value: 'high' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
  });
  expect(createTask).toHaveBeenCalledWith(
    expect.objectContaining({
      productId: 1,
      title: 'Renew SSL certificate',
      productColumnId: 5,
      priority: 'high',
      sprintIds: [3],
    }),
  );
  expect(onClose).toHaveBeenCalled();
  expect(mockAddNotification).toHaveBeenCalledWith(
    'Task “Renew SSL certificate” created.',
    'success',
    8000,
    undefined,
    'Open task',
    expect.any(Function),
  );
});

test('sends backlog tasks without a sprint and asks for a title before creating', async () => {
  jest.mocked(createTask).mockResolvedValue({ id: 43 });
  renderDialog();
  await screen.findByRole('option', { name: 'Sprint 2' });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
  });
  expect(createTask).not.toHaveBeenCalled();
  expect(screen.getByText('Enter a task title.')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), { target: { value: 'Audit log export' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Add to' }), { target: { value: 'backlog' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
  });
  expect(createTask).toHaveBeenCalledWith(expect.objectContaining({ title: 'Audit log export', sprintIds: [] }));
});

test('keeps the dialog open with the server message when creation fails', async () => {
  jest.mocked(createTask).mockRejectedValue(new Error('Column is full'));
  const onClose = renderDialog();
  fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), { target: { value: 'Rotate keys' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));
  });
  await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole('textbox', { name: 'Title' })).toHaveValue('Rotate keys');
});
