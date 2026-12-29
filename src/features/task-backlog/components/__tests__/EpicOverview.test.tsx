import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
jest.mock('react-router-dom', () => ({
  Link: ({ to, children, ...rest }: { to: string; children: React.ReactNode }) => (
    <a href={to} {...rest}>
      {children}
    </a>
  ),
}));
import { EpicOverview } from '../EpicOverview';
import { createTask, fetchTaskSummariesForProduct } from '@/features/task-management/api/taskApi';

jest.mock('@/features/task-management/api/taskApi', () => ({
  createTask: jest.fn(),
  fetchTaskSummariesForProduct: jest.fn(),
}));

const columns = [
  { id: 5, status: 'todo' as const },
  { id: 7, status: 'done' as const },
];
const base = { productId: 1, status: 'todo', priority: 'medium', productColumnId: 5 };
const tasks = [
  { ...base, id: 10, title: 'Payments', taskType: 'epic' },
  { ...base, id: 11, title: 'Onboarding', taskType: 'epic', productColumnId: 7 },
  { ...base, id: 1, title: 'Card form', parentTaskId: 10, productColumnId: 7 },
  { ...base, id: 2, title: 'Refunds', parentTaskId: 10 },
  { ...base, id: 3, title: 'Loose task', parentTaskId: null },
];

const renderOverview = (canEdit = true) =>
  render(
    <>
      <EpicOverview productId={1} columns={columns} locale="en" canEdit={canEdit} />
    </>,
  );

test('lists open epics with progress and hides completed ones until asked', async () => {
  jest.mocked(fetchTaskSummariesForProduct).mockResolvedValue(tasks as never);
  renderOverview();
  expect(await screen.findByRole('link', { name: /Payments/ })).toBeInTheDocument();
  expect(screen.getByText(/1 of 2|1\/2/)).toBeInTheDocument();
  expect(screen.getByRole('progressbar')).toHaveAttribute('value', '50');
  expect(screen.queryByRole('link', { name: /Onboarding/ })).not.toBeInTheDocument();
  expect(screen.getByText(/1 tasks are not linked/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.getByRole('link', { name: /Onboarding/ })).toBeInTheDocument();
});

test('creates an epic in the backlog and reloads', async () => {
  jest.mocked(fetchTaskSummariesForProduct).mockResolvedValue(tasks as never);
  jest.mocked(createTask).mockResolvedValue({ id: 50 } as never);
  renderOverview();
  await screen.findByRole('link', { name: /Payments/ });
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Reporting' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create epic' }));
  await waitFor(() =>
    expect(createTask).toHaveBeenCalledWith(
      expect.objectContaining({
        productId: 1,
        title: 'Reporting',
        taskType: 'epic',
        parentTaskId: null,
        sprintIds: [],
        productColumnId: 5,
      }),
    ),
  );
  await waitFor(() => expect(fetchTaskSummariesForProduct).toHaveBeenCalledTimes(2));
});

test('explains what to do when there are no epics', async () => {
  jest.mocked(fetchTaskSummariesForProduct).mockResolvedValue([tasks[4]] as never);
  renderOverview(false);
  expect(await screen.findByText(/No epics yet/)).toBeInTheDocument();
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
});
