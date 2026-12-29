import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useTaskSummaryDetail, TASK_DETAIL_TIMEOUT_MS } from '../useTaskSummaryDetail';
import { getTaskDetail } from '../../api/taskApi';
import { TaskApiError } from '../../api/apiResult';
import type { Task } from '../../types';

jest.mock('../../api/taskApi', () => ({ getTaskDetail: jest.fn() }));
const fetchDetail = getTaskDetail as jest.Mock;
const resolved = jest.fn(),
  unavailable = jest.fn();
const makeTask = (id = 1, revision = '0x000000000000000A'): Task => ({
  id,
  productId: 7,
  title: 'Task',
  description: '',
  priority: 'medium',
  status: 'todo',
  assignee: '',
  dueDate: '',
  createdAt: '',
  tags: '',
  comments: [],
  attachments: [],
  summaryOnly: true,
  revision,
});
function deferred() {
  let resolve!: (value: Task) => void;
  const promise = new Promise<Task>(yes => {
    resolve = yes;
  });
  return { promise, resolve };
}
function Fixture({
  id = 1,
  revision = '0x000000000000000A',
  open = true,
  scopeKey = 'user:1:product:7',
  rejectMerge = false,
}: {
  id?: number;
  revision?: string;
  open?: boolean;
  scopeKey?: string;
  rejectMerge?: boolean;
}) {
  const [detail, setDetail] = React.useState<Task | null>(null);
  const task = detail?.id === id ? detail : makeTask(id, revision);
  const { error, retry } = useTaskSummaryDetail({
    open,
    task,
    productId: 7,
    scopeKey,
    locale: 'en',
    isDeleted: () => false,
    onResolved: canonical => {
      resolved(canonical);
      if (!rejectMerge) setDetail(canonical);
    },
    onUnavailable: unavailable,
  });
  return (
    <>
      {open &&
        (error ? (
          <p role="alert">{error}</p>
        ) : task.summaryOnly ? (
          <p role="status">Loading</p>
        ) : (
          <p>Canonical detail</p>
        ))}
      <button onClick={retry}>Retry</button>
    </>
  );
}
beforeEach(() => {
  fetchDetail.mockReset();
  resolved.mockReset();
  unavailable.mockReset();
});
afterEach(() => jest.useRealTimers());

it('loads and promotes a canonical snapshot at the same revision', async () => {
  fetchDetail.mockResolvedValue(makeTask());
  render(<Fixture />);
  expect(await screen.findByText('Canonical detail')).toBeInTheDocument();
  expect(resolved).toHaveBeenCalledWith(expect.objectContaining({ summaryOnly: false }));
  expect(fetchDetail).toHaveBeenCalledTimes(1);
});
it('retries one stale detail response and never promotes older data', async () => {
  fetchDetail.mockResolvedValueOnce(makeTask(1, '0x0000000000000009')).mockResolvedValueOnce(makeTask());
  render(<Fixture />);
  expect(await screen.findByText('Canonical detail')).toBeInTheDocument();
  expect(fetchDetail).toHaveBeenCalledTimes(2);
  expect(resolved).toHaveBeenCalledTimes(1);
});
it('shows Retry instead of spinning forever when the backend keeps returning stale data', async () => {
  fetchDetail.mockResolvedValue(makeTask(1, '0x0000000000000009'));
  render(<Fixture />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Please retry');
  expect(screen.queryByRole('status')).not.toBeInTheDocument();
  expect(resolved).not.toHaveBeenCalled();
});
it('does not cancel continuously when realtime revisions advance while loading', async () => {
  const pending = deferred();
  fetchDetail.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(makeTask(1, '0x000000000000000B'));
  const view = render(<Fixture />);
  view.rerender(<Fixture revision="0x000000000000000B" />);
  expect(fetchDetail).toHaveBeenCalledTimes(1);
  await act(async () => pending.resolve(makeTask()));
  expect(await screen.findByText('Canonical detail')).toBeInTheDocument();
  expect(fetchDetail).toHaveBeenCalledTimes(2);
});
it('times out even when abort is ignored, ignores the late result, and allows retry', async () => {
  jest.useFakeTimers();
  const pending = deferred();
  fetchDetail.mockReturnValueOnce(pending.promise).mockResolvedValueOnce(makeTask());
  render(<Fixture />);
  const signal = fetchDetail.mock.calls[0][1].signal;
  await act(async () => {
    jest.advanceTimersByTime(TASK_DETAIL_TIMEOUT_MS);
  });
  expect(screen.getByRole('alert')).toHaveTextContent('took too long');
  expect(signal.aborted).toBe(true);
  await act(async () => pending.resolve(makeTask(1, '0x0000000000000009')));
  expect(resolved).not.toHaveBeenCalled();
  expect(fetchDetail).toHaveBeenCalledTimes(1);
  await act(async () => fireEvent.click(screen.getByText('Retry')));
  expect(screen.getByText('Canonical detail')).toBeInTheDocument();
});
it.each(['close', 'scope', 'task'])('ignores old responses after a %s change', async change => {
  const pending = deferred();
  fetchDetail.mockReturnValueOnce(pending.promise).mockImplementation(() => new Promise(() => {}));
  const view = render(<Fixture />);
  const signal = fetchDetail.mock.calls[0][1].signal;
  view.rerender(
    <Fixture
      open={change !== 'close'}
      id={change === 'task' ? 2 : 1}
      scopeKey={change === 'scope' ? 'user:2:product:7' : 'user:1:product:7'}
    />,
  );
  await act(async () => pending.resolve(makeTask()));
  expect(signal.aborted).toBe(true);
  expect(resolved).not.toHaveBeenCalled();
});
it('routes permission/deletion errors through the existing unavailable-record handler', async () => {
  fetchDetail.mockRejectedValue(new TaskApiError(403, 'Forbidden'));
  render(<Fixture />);
  await waitFor(() => expect(unavailable).toHaveBeenCalledWith(expect.objectContaining({ status: 403 }), 1));
});
it('shows an error if a newer queued summary prevents the parent from applying the detail', async () => {
  fetchDetail.mockResolvedValue(makeTask());
  render(<Fixture rejectMerge />);
  expect(await screen.findByRole('alert')).toHaveTextContent('The task changed');
});
