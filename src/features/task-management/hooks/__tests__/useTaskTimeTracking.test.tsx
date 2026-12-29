import { act, renderHook } from '@testing-library/react';
import { authFetch } from '@/lib/api/apiClient';
import type { Task } from '../../types';
import { useTaskTimeTracking } from '../useTaskTimeTracking';

jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));

const addNotification = jest.fn();
const reportError = jest.fn();
const options = {
  currentProductId: 1,
  user: { userId: 7, username: 'ada' },
  selectedTask: { id: 5, title: 'Fix login' } as Task,
  showTaskDetail: false,
  appDialog: {},
  feedback: { addNotification, reportError, notifyModalSuccess: jest.fn(), locale: 'en' },
} as unknown as Parameters<typeof useTaskTimeTracking>[0];

function openForm(changes: { startTime?: string } = {}) {
  const { result } = renderHook(() => useTaskTimeTracking(options));
  act(() => {
    result.current.setShowTimeEntryModal(true);
    result.current.setTimeEntryForm(form => ({ ...form, task: 'Wrote tests', ...changes }));
  });
  return result;
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

test('the dialog keeps what was typed when the entry cannot be saved', async () => {
  (authFetch as jest.Mock).mockResolvedValue({
    ok: false,
    status: 500,
    headers: new Headers(),
    json: async () => ({}),
  });
  const result = openForm();
  await act(() => result.current.handleAddTimeEntry());
  expect(reportError).toHaveBeenCalledTimes(1);
  expect(result.current.showTimeEntryModal).toBe(true);
  expect(result.current.timeEntryForm.task).toBe('Wrote tests');
});

test('the dialog stays open when a time is missing', async () => {
  const result = openForm({ startTime: '' });
  await act(() => result.current.handleAddTimeEntry());
  expect(authFetch).not.toHaveBeenCalled();
  expect(addNotification).toHaveBeenCalledWith('Please enter a valid start and end time.', 'warning');
  expect(result.current.showTimeEntryModal).toBe(true);
});

test('a saved entry closes and clears the dialog', async () => {
  (authFetch as jest.Mock).mockResolvedValue({ ok: true, status: 200, json: async () => [] });
  const result = openForm();
  await act(() => result.current.handleAddTimeEntry());
  expect(result.current.showTimeEntryModal).toBe(false);
  expect(result.current.timeEntryForm.task).toBe('');
});

test('entries that load late are not listed on the task opened meanwhile', async () => {
  const answers = new Map<string | null, (entries: unknown[]) => void>();
  (authFetch as jest.Mock).mockImplementation(
    (url: string) =>
      new Promise(resolve =>
        answers.set(new URL(url).searchParams.get('taskId'), entries =>
          resolve({ ok: true, status: 200, json: async () => entries }),
        ),
      ),
  );
  const { result, rerender } = renderHook(
    ({ id }) => useTaskTimeTracking({ ...options, showTaskDetail: true, selectedTask: { id } as Task }),
    { initialProps: { id: 1 } },
  );
  rerender({ id: 2 });
  await act(async () => answers.get('2')?.([{ id: 22, hours: 1 }]));
  await act(async () => answers.get('1')?.([{ id: 11, hours: 1 }]));
  expect(result.current.timeEntries.map(entry => entry.id)).toEqual([22]);
  expect(result.current.loadingTimeEntries).toBe(false);
});

test.each([
  ['just after midnight', new Date(2026, 5, 10, 0, 30)],
  ['just before midnight', new Date(2026, 5, 10, 23, 30)],
])('a new entry is dated with the local day %s', (_moment, now) => {
  jest.useFakeTimers();
  jest.setSystemTime(now);
  const { result } = renderHook(() => useTaskTimeTracking(options));
  jest.useRealTimers();
  expect(result.current.timeEntryForm.date).toBe('2026-06-10');
});
