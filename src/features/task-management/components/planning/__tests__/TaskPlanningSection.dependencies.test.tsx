import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import TaskPlanningSection from '../TaskPlanningSection';
import {
  addTaskDependency,
  addTaskRelation,
  getTaskDependencies,
  removeTaskDependency,
  removeTaskRelation,
  type TaskDependencies,
} from '@/features/task-management/api/taskPlanningApi';

jest.mock('@/features/task-management/api/taskPlanningApi', () => ({
  addTaskDependency: jest.fn(),
  getTaskDependencies: jest.fn(),
  removeTaskDependency: jest.fn(),
  addTaskRelation: jest.fn(),
  removeTaskRelation: jest.fn(),
}));
jest.mock('@/features/task-management/api/taskApi', () => ({
  fetchTaskSummariesForProduct: () =>
    Promise.resolve([
      { id: 4, productId: 1, title: 'Write docs' },
      { id: 9, productId: 1, title: 'Login' },
    ]),
}));
jest.mock('@/lib/format/productKeys', () => ({ productKeyFor: () => 'CQW', hasProductKey: () => true }));
jest.mock('react-markdown', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
jest.mock('remark-breaks', () => ({ __esModule: true, default: () => undefined }));
jest.mock('remark-gfm', () => ({ __esModule: true, default: () => undefined }));

const none = { blockedBy: [], blocks: [] } as unknown as TaskDependencies;
const blocksDocs = {
  blockedBy: [],
  blocks: [{ id: 4, title: 'Write docs', taskType: 'task', isDone: false, columnLabel: 'Todo' }],
} as unknown as TaskDependencies;
const task = { id: 9, productId: 1, title: 'Login', acceptanceCriteria: null } as never;

test('adds a "blocks" link on the other task and reloads this task\'s dependencies', async () => {
  jest.mocked(getTaskDependencies).mockResolvedValueOnce(none).mockResolvedValueOnce(blocksDocs);
  jest.mocked(addTaskDependency).mockResolvedValue(none);
  render(<TaskPlanningSection selectedTask={task} locale="en" onSavePlanning={jest.fn()} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Dependencies' }));
  await screen.findByRole('option', { name: 'CQW-4 · Write docs' });
  fireEvent.change(screen.getByLabelText('Dependency type'), { target: { value: 'blocks' } });
  fireEvent.change(screen.getByLabelText('Choose the blocked task'), { target: { value: '4' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Add dependency' }));
  });
  expect(addTaskDependency).toHaveBeenCalledWith(4, 9);
  expect(await screen.findByText('CQW-4 · Write docs')).toBeInTheDocument();
});

test('removes a "blocks" link from the other task', async () => {
  jest.mocked(getTaskDependencies).mockResolvedValueOnce(blocksDocs).mockResolvedValueOnce(none);
  jest.mocked(removeTaskDependency).mockResolvedValue(none);
  render(<TaskPlanningSection selectedTask={task} locale="en" onSavePlanning={jest.fn()} />);
  const remove = await screen.findByRole('button', { name: 'Remove dependency on Write docs' });
  await act(async () => {
    fireEvent.click(remove);
  });
  expect(removeTaskDependency).toHaveBeenCalledWith(4, 9);
});

test('acceptance criteria written as a list can be ticked off', async () => {
  jest.mocked(getTaskDependencies).mockResolvedValue(none);
  const save = jest.fn().mockResolvedValue(undefined);
  const withCriteria = {
    id: 9,
    productId: 1,
    title: 'Login',
    acceptanceCriteria: '- [x] Login works\n- Error message is shown',
  } as never;
  render(<TaskPlanningSection selectedTask={withCriteria} locale="en" onSavePlanning={save} />);
  expect(screen.getByText('1/2 met')).toBeInTheDocument();
  expect(screen.getByRole('checkbox', { name: 'Login works' })).toBeChecked();
  await act(async () => {
    fireEvent.click(screen.getByRole('checkbox', { name: 'Error message is shown' }));
  });
  expect(save).toHaveBeenCalledWith({ acceptanceCriteria: '- [x] Login works\n- [x] Error message is shown' });
  await screen.findByRole('button', { name: 'Dependencies' });
});

const relatedDocs = {
  blockedBy: [],
  blocks: [],
  relatesTo: [{ id: 4, title: 'Write docs', taskType: 'task', isDone: false, columnLabel: 'Todo' }],
} as unknown as TaskDependencies;

test('links a related task without touching blockers', async () => {
  jest.mocked(getTaskDependencies).mockResolvedValueOnce(none);
  jest.mocked(addTaskRelation).mockResolvedValue(relatedDocs);
  render(<TaskPlanningSection selectedTask={task} locale="en" onSavePlanning={jest.fn()} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Dependencies' }));
  await screen.findByRole('option', { name: 'CQW-4 · Write docs' });
  fireEvent.change(screen.getByLabelText('Dependency type'), { target: { value: 'relatesTo' } });
  fireEvent.change(screen.getByLabelText('Choose a related task'), { target: { value: '4' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Add dependency' }));
  });
  expect(addTaskRelation).toHaveBeenCalledWith(9, 4);
  expect(addTaskDependency).not.toHaveBeenCalledWith(9, 4);
  expect(await screen.findByText('CQW-4 · Write docs')).toBeInTheDocument();
  expect(screen.queryByRole('option', { name: 'CQW-4 · Write docs' })).not.toBeInTheDocument();
  expect(screen.queryByText(/open blocker/i)).not.toBeInTheDocument();
});

test('removes a related task link', async () => {
  jest.mocked(getTaskDependencies).mockResolvedValueOnce(relatedDocs);
  jest.mocked(removeTaskRelation).mockResolvedValue({ ...none, relatesTo: [] } as TaskDependencies);
  render(<TaskPlanningSection selectedTask={task} locale="en" onSavePlanning={jest.fn()} />);
  const remove = await screen.findByRole('button', { name: 'Remove relation: Write docs' });
  await act(async () => {
    fireEvent.click(remove);
  });
  expect(removeTaskRelation).toHaveBeenCalledWith(9, 4);
  // With nothing linked any more the section folds back into its "+ Dependencies" button.
  expect(await screen.findByRole('button', { name: 'Dependencies' })).toBeInTheDocument();
});

test('empty acceptance criteria and dependencies are small add buttons', async () => {
  jest.mocked(getTaskDependencies).mockResolvedValue(none);
  render(<TaskPlanningSection selectedTask={task} locale="en" onSavePlanning={jest.fn()} />);
  expect(screen.getByRole('button', { name: 'Acceptance criteria' })).toBeInTheDocument();
  await screen.findByRole('button', { name: 'Dependencies' });
  expect(screen.queryByText('No dependencies.')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Dependency type')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Acceptance criteria' }));
  expect(screen.getByRole('textbox', { name: 'Acceptance criteria' })).toHaveFocus();
});
