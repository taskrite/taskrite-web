import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { BacklogQuickAdd, quickAddColumnId } from '../BacklogQuickAdd';
import { createTask } from '@/features/task-management/api/taskApi';

jest.mock('@/features/task-management/api/taskApi', () => ({ createTask: jest.fn() }));

const columns = [
  { id: 7, status: 'done' },
  { id: 5, status: 'todo' },
  { id: 6, status: 'todo', isDefault: true },
];

test('new items start in the default to-do column', () => {
  expect(quickAddColumnId(columns)).toBe(6);
  expect(
    quickAddColumnId([
      { id: 7, status: 'done' },
      { id: 5, status: 'todo' },
    ]),
  ).toBe(5);
  expect(quickAddColumnId([])).toBeNull();
});

test('adds a backlog item with Enter and keeps the field open for the next one', async () => {
  jest.mocked(createTask).mockResolvedValue({ id: 99 } as never);
  const created = jest.fn();
  render(
    <BacklogQuickAdd
      productId={1}
      sprintId={null}
      columns={columns}
      locale="en"
      sectionLabel="Backlog"
      onCreated={created}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: '+ Add task' }));
  const input = screen.getByRole('textbox', { name: 'Add a task to Backlog' });
  fireEvent.change(input, { target: { value: '  Export to CSV ' } });
  await act(async () => {
    fireEvent.submit(input.closest('form')!);
  });
  expect(createTask).toHaveBeenCalledWith(
    expect.objectContaining({
      productId: 1,
      title: 'Export to CSV',
      sprintIds: [],
      productColumnId: 6,
      taskType: 'task',
    }),
  );
  expect(created).toHaveBeenCalled();
  expect(input).toHaveValue('');
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(screen.getByRole('button', { name: '+ Add task' })).toBeInTheDocument();
});

test('adds the item to the sprint of the section', async () => {
  jest.mocked(createTask).mockResolvedValue({ id: 100 } as never);
  render(
    <BacklogQuickAdd
      productId={1}
      sprintId={3}
      columns={columns}
      locale="en"
      sectionLabel="Sprint 3"
      onCreated={jest.fn()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: '+ Add task' }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Fix login' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  });
  expect(createTask).toHaveBeenCalledWith(expect.objectContaining({ sprintIds: [3] }));
});
