import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import TaskManagementOverlays from '../TaskManagementOverlays';
import { overlaysFixture } from '../__fixtures__/overlaysFixture';
import { useTaskSummaryDetail } from '../../hooks/useTaskSummaryDetail';
import { authFetch } from '@/lib/api/apiClient';
import type { Task } from '../../types';

jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));

const mockModuleStarted = jest.fn();
let mockModule: Promise<{ default: React.ComponentType<{ selectedTask: Task }> }>;
jest.mock('../detail/TaskDetailDrawer', () => {
  mockModuleStarted();
  return mockModule;
});

const task: Task = {
  id: 42,
  productId: 7,
  title: 'Pending task',
  summaryOnly: true,
  description: '',
  revision: '0x0000000000000001',
  status: 'todo',
  priority: 'medium',
  assignee: '',
  dueDate: '',
  createdAt: '',
  tags: '',
  comments: [],
  attachments: [],
};
const fetchDetail = jest.mocked(authFetch);
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
const canonicalResponse = () => json({ task: { ...task, summaryOnly: false, title: 'Canonical task' } });

function Fixture({ scopeKey = 'product:7', admitted = true }: { scopeKey?: string; admitted?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [detail, setDetail] = React.useState<Task | null>(null);
  const [unavailable, setUnavailable] = React.useState<number>();
  const current = detail ?? task;
  const { error, retry } = useTaskSummaryDetail({
    open: open && admitted,
    task: current,
    productId: 7,
    scopeKey,
    locale: 'en',
    onResolved: setDetail,
    onUnavailable: failure => {
      setUnavailable(failure.status);
      setOpen(false);
    },
    isDeleted: () => false,
  });
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setDetail(null);
          setOpen(true);
        }}
      >
        Open task card
      </button>
      {unavailable && <p role="alert">Unavailable {unavailable}</p>}
      {admitted && (
        <TaskManagementOverlays
          {...overlaysFixture({
            showTaskDetail: open,
            selectedTask: current,
            locale: 'en',
            theme: 'dark',
            columns: [],
            summaryDetailError: error,
            onRetrySummaryDetail: retry,
            handleCloseTaskDetail: () => setOpen(false),
          })}
        />
      )}
    </>
  );
}

beforeEach(() => {
  fetchDetail.mockReset();
});

test('characterizes the cold detail and module dependency, then opens warm with canonical data', async () => {
  let releaseChunk!: () => void;
  mockModule = Object.assign(
    new Promise<{ default: React.ComponentType<{ selectedTask: Task }> }>(resolve => {
      releaseChunk = () => resolve({ default: ({ selectedTask }) => <h2>{selectedTask.title}</h2> });
    }),
    { __esModule: true },
  );
  const samples: Array<{ label: string; ms: number }> = [];
  let start = performance.now();
  const record = (label: string) => samples.push({ label, ms: performance.now() - start });
  mockModuleStarted.mockImplementation(() => record('module-start'));
  let releaseData!: () => void;
  fetchDetail.mockImplementation(() => {
    record('detail-start');
    return new Promise(resolve => {
      releaseData = () => {
        record('detail-response');
        resolve(canonicalResponse());
      };
    });
  });
  let commits = 0;
  const view = render(
    <React.Profiler
      id="detail"
      onRender={() => {
        commits++;
      }}
    >
      <Fixture />
    </React.Profiler>,
  );
  expect(fetchDetail).not.toHaveBeenCalled();
  expect(mockModuleStarted).not.toHaveBeenCalled();

  const opener = screen.getByRole('button', { name: 'Open task card' });
  opener.focus();
  start = performance.now();
  const initialCommits = commits;
  fireEvent.click(opener);
  expect(screen.getByRole('dialog', { name: 'Task #42' })).toHaveTextContent('Pending task');
  record('pending-dom');
  const pendingNodes = view.container.querySelectorAll('.task-detail-pending *').length;
  expect(fetchDetail.mock.calls[0]).toEqual([
    expect.stringMatching(/\/api\/tasks\/42$/),
    { signal: expect.any(AbortSignal) },
  ]);
  await act(async () => {});
  const moduleStartedWhileDetailPending = mockModuleStarted.mock.calls.length === 1;
  expect(moduleStartedWhileDetailPending).toBe(true);
  expect(screen.queryByRole('heading', { name: 'Canonical task' })).not.toBeInTheDocument();
  await act(async () => releaseData());
  expect(screen.getByRole('status')).toHaveTextContent('Loading task details');
  expect(mockModuleStarted).toHaveBeenCalledTimes(1);
  await act(async () => {
    record('module-ready');
    releaseChunk();
  });
  expect(await screen.findByRole('heading', { name: 'Canonical task' })).toBeVisible();
  record('usable-dom');
  const cold = {
    moduleStartedWhileDetailPending,
    pendingNodes,
    commits: commits - initialCommits,
    calls: fetchDetail.mock.calls.length,
    samples: [...samples],
  };

  // A separate open uses the same loaded module and still requires canonical data.
  view.unmount();
  samples.length = 0;
  commits = 0;
  const warm = render(
    <React.Profiler
      id="detail"
      onRender={() => {
        commits++;
      }}
    >
      <Fixture />
    </React.Profiler>,
  );
  const warmInitialCommits = commits;
  start = performance.now();
  fireEvent.click(screen.getByRole('button', { name: 'Open task card' }));
  expect(screen.getByRole('status')).toBeInTheDocument();
  record('pending-dom');
  expect(screen.queryByRole('heading', { name: 'Canonical task' })).not.toBeInTheDocument();
  await act(async () => releaseData());
  expect(await screen.findByRole('heading', { name: 'Canonical task' })).toBeVisible();
  record('usable-dom');
  expect(fetchDetail).toHaveBeenCalledTimes(2);
  expect(mockModuleStarted).toHaveBeenCalledTimes(1);
  warm.unmount();
  console.info(
    'P3_DETAIL_TRACE',
    JSON.stringify({
      cold,
      warm: {
        calls: 1,
        extraModuleEvaluations: 0,
        commits: commits - warmInitialCommits,
        samples,
      },
    }),
  );
});

it.each([401, 403, 404])('keeps canonical controls hidden for HTTP %s', async status => {
  fetchDetail.mockResolvedValueOnce(json({}, status));
  render(<Fixture />);
  const opener = screen.getByRole('button', { name: 'Open task card' });
  opener.focus();
  fireEvent.click(opener);
  expect(await screen.findByRole('alert')).toHaveTextContent(`Unavailable ${status}`);
  expect(screen.queryByRole('heading', { name: 'Canonical task' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Retry' })).not.toBeInTheDocument();
  expect(fetchDetail).toHaveBeenCalledTimes(1);
  expect(opener).toHaveFocus();
});

test('a retry after HTTP 500 still loads detail on demand', async () => {
  fetchDetail.mockResolvedValueOnce(json({}, 500)).mockResolvedValueOnce(canonicalResponse());
  render(<Fixture />);
  fireEvent.click(screen.getByRole('button', { name: 'Open task card' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Please retry');
  expect(screen.queryByRole('heading', { name: 'Canonical task' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('heading', { name: 'Canonical task' })).toBeVisible();
  expect(fetchDetail).toHaveBeenCalledTimes(2);
});

it.each(['Escape', 'revoke'] as const)('aborts the pending detail on %s and ignores a late response', async reason => {
  let deliver!: (response: Response) => void;
  fetchDetail.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        deliver = resolve;
      }),
  );
  const view = render(<Fixture />);
  const opener = screen.getByRole('button', { name: 'Open task card' });
  opener.focus();
  fireEvent.click(opener);
  const close = screen.getByRole('button', { name: 'Close' });
  expect(close).toHaveFocus();
  if (reason === 'Escape') fireEvent.keyDown(close, { key: 'Escape' });
  else view.rerender(<Fixture admitted={false} scopeKey="revoked" />);
  expect(opener).toHaveFocus();
  expect(fetchDetail.mock.calls[0][1]?.signal?.aborted).toBe(true);
  await act(async () => deliver(canonicalResponse()));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Canonical task' })).not.toBeInTheDocument();
  expect(fetchDetail).toHaveBeenCalledTimes(1);
});
