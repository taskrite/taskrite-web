import { ApiError } from '@/lib/api/apiErrors';
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CompleteSprintDialog } from '../CompleteSprintDialog';
import { loadSprintTasks } from '../../api/loadSprintTasks';
import type { SprintItem, TaskItem } from '@/features/task-management';

jest.mock('../../api/loadSprintTasks', () => ({ loadSprintTasks: jest.fn() }));
const load = loadSprintTasks as jest.MockedFunction<typeof loadSprintTasks>;
const sprint = { id: 2, productId: 1, name: 'Sprint 2', status: 'active', sprintRevision: 3 } as SprintItem;
const originalCrypto = Object.getOwnPropertyDescriptor(global, 'crypto');
beforeAll(() => {
  Object.defineProperty(global, 'crypto', {
    value: { randomUUID: jest.fn(() => 'e06ac05b-b775-4f18-b665-5ebd14a2489e') },
    configurable: true,
  });
});
afterAll(() => {
  if (originalCrypto) Object.defineProperty(global, 'crypto', originalCrypto);
});
const tasks = [
  { id: 1, status: 'production', storyPoints: 5 },
  { id: 2, status: 'todo', storyPoints: 3 },
] as TaskItem[];

it('loads complete totals, blocks duplicate submits, and retains data after a failed completion', async () => {
  load.mockResolvedValue(tasks);
  let reject!: (reason: Error) => void;
  const confirm = jest.fn(
    () =>
      new Promise<void>((_, fail) => {
        reject = fail;
      }),
  );
  const close = jest.fn();
  render(
    <CompleteSprintDialog
      sprint={sprint}
      nextSprint={null}
      theme="light"
      isTaskCompleted={task => task.status === 'production'}
      onClose={close}
      onConfirm={confirm}
    />,
  );
  await screen.findByText('5 SP');
  expect(screen.getByText('3 SP')).toBeInTheDocument();
  const submit = screen.getByRole('button', { name: 'Sprinti tamamla' });
  fireEvent.click(submit);
  fireEvent.click(submit);
  expect(confirm).toHaveBeenCalledTimes(1);
  expect(confirm).toHaveBeenCalledWith(
    expect.objectContaining({
      unfinishedDisposition: 'backlog',
      expectedSprintRevision: 3,
      expectedTaskRevisions: [
        { taskId: 1, sprintRevision: 0 },
        { taskId: 2, sprintRevision: 0 },
      ],
    }),
  );
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(close).not.toHaveBeenCalled();
  await act(async () => reject(new ApiError(409, { body: { code: 'sprint_state_conflict' } })));
  expect(screen.getByText('5 SP')).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Sprinti tamamla' })).toBeEnabled());
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(close).toHaveBeenCalledTimes(1);
});

it('sends the selected destination and keeps a stable idempotency key after a failed request', async () => {
  load.mockResolvedValue(tasks);
  const confirm = jest.fn().mockRejectedValue(new ApiError(409, { body: { code: 'sprint_state_conflict' } }));
  render(
    <CompleteSprintDialog
      sprint={sprint}
      nextSprint={null}
      theme="light"
      locale="en"
      isTaskCompleted={task => task.status === 'production'}
      onClose={jest.fn()}
      onConfirm={confirm}
    />,
  );
  await screen.findByText('5 SP');
  expect(screen.getByRole('radio', { name: /Move to a planned sprint/ })).toBeDisabled();
  fireEvent.click(screen.getByRole('radio', { name: /Move to Backlog/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Complete sprint' }));
  await screen.findByText('The sprint changed or cannot be edited in its current state. Load the latest information.');
  fireEvent.click(screen.getByRole('button', { name: 'Complete sprint' }));
  await waitFor(() => expect(confirm).toHaveBeenCalledTimes(2));
  expect(confirm.mock.calls[0][0].unfinishedDisposition).toBe('backlog');
  expect(confirm.mock.calls[0][0].idempotencyKey).toBe(confirm.mock.calls[1][0].idempotencyKey);
});

it('prevents completion when the full sprint data cannot be loaded', async () => {
  load.mockRejectedValue(new Error('Görevler yüklenemedi'));
  const confirm = jest.fn();
  render(
    <CompleteSprintDialog
      sprint={sprint}
      nextSprint={null}
      theme="dark"
      isTaskCompleted={() => false}
      onClose={jest.fn()}
      onConfirm={confirm}
    />,
  );
  await screen.findByRole('alert');
  expect(screen.getByRole('button', { name: 'Sprinti tamamla' })).toBeDisabled();
  expect(confirm).not.toHaveBeenCalled();
});

it('offers only eligible same-product planned destinations and submits the selected revision scope', async () => {
  load.mockResolvedValue(tasks);
  const confirm = jest.fn().mockResolvedValue(undefined);
  const valid = { ...sprint, id: 3, status: 'planned', name: 'Eligible sprint' } as SprintItem;
  const foreign = { ...valid, id: 4, productId: 99, name: 'Foreign sprint' };
  const completed = { ...valid, id: 5, status: 'completed', name: 'Completed sprint' } as SprintItem;
  render(
    <CompleteSprintDialog
      sprint={sprint}
      nextSprint={foreign}
      nextSprints={[completed, foreign, valid]}
      theme="dark"
      locale="en"
      isTaskCompleted={task => task.status === 'production'}
      onClose={jest.fn()}
      onConfirm={confirm}
    />,
  );
  await screen.findByText('Total tasks');
  fireEvent.click(screen.getByRole('radio', { name: 'Move to a planned sprint' }));
  expect(screen.getByRole('combobox', { name: 'Destination sprint' })).toHaveValue('3');
  expect(screen.queryByRole('option', { name: 'Foreign sprint' })).not.toBeInTheDocument();
  expect(screen.queryByRole('option', { name: 'Completed sprint' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Complete sprint' }));
  await waitFor(() =>
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ targetSprintId: 3, expectedSprintRevision: 3 })),
  );
});

it('shows the sprint goal and starts the chosen next sprint only when asked', async () => {
  load.mockResolvedValue(tasks);
  const confirm = jest.fn().mockResolvedValue(undefined);
  const next = { id: 3, productId: 1, name: 'Sprint 3', status: 'planned', startDate: '2026-12-18' } as SprintItem;
  render(
    <CompleteSprintDialog
      sprint={{ ...sprint, goal: 'Ship OTP login', endDate: '2026-12-17' }}
      nextSprint={next}
      theme="light"
      isTaskCompleted={task => task.status === 'production'}
      onClose={jest.fn()}
      onConfirm={confirm}
    />,
  );
  await screen.findByText('5 SP');
  expect(screen.getByText('Ship OTP login')).toBeInTheDocument();
  const startNext = screen.getByRole('checkbox', { name: 'Tamamladıktan sonra "Sprint 3" sprintini başlat' });
  expect(startNext).not.toBeChecked();
  fireEvent.click(startNext);
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Sprinti tamamla' }));
  });
  expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ unfinishedDisposition: 'backlog' }), next);
});

it('saves review and retrospective notes written while closing', async () => {
  load.mockResolvedValue(tasks);
  const confirm = jest.fn().mockResolvedValue(undefined);
  render(
    <CompleteSprintDialog
      sprint={{ ...sprint, retrospectiveNotes: 'Old note' }}
      nextSprint={null}
      theme="light"
      isTaskCompleted={task => task.status === 'production'}
      onClose={jest.fn()}
      onConfirm={confirm}
    />,
  );
  await screen.findByText('5 SP');
  const retro = screen.getByRole('textbox', { name: /Retrospektif notları/ });
  expect(retro).toHaveValue('Old note');
  fireEvent.change(retro, { target: { value: 'Daily çok uzun sürdü' } });
  fireEvent.change(screen.getByRole('textbox', { name: /Sprint review notları/ }), { target: { value: '  ' } });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Sprinti tamamla' }));
  });
  expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ unfinishedDisposition: 'backlog' }), undefined, {
    reviewNotes: null,
    retrospectiveNotes: 'Daily çok uzun sürdü',
  });
});
