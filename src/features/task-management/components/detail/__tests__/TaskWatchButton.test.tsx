import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import TaskWatchButton from '../TaskWatchButton';
import { getTaskWatchers, normalizeWatchers, setTaskWatching } from '@/features/task-management/api/taskWatchersApi';

jest.mock('@/features/task-management/api/taskWatchersApi', () => ({
  ...jest.requireActual('@/features/task-management/api/taskWatchersApi'),
  getTaskWatchers: jest.fn(),
  setTaskWatching: jest.fn(),
}));

const notWatching = { available: true, isWatching: false, watchers: [{ userId: 2, name: 'Ada' }] };
const watching = {
  available: true,
  isWatching: true,
  watchers: [
    { userId: 2, name: 'Ada' },
    { userId: 7, name: 'Can' },
  ],
};

test('starts and stops watching', async () => {
  jest.mocked(getTaskWatchers).mockResolvedValue(notWatching);
  jest.mocked(setTaskWatching).mockResolvedValueOnce(watching).mockResolvedValueOnce(notWatching);
  render(<TaskWatchButton taskId={9} locale="en" />);
  const button = await screen.findByRole('button', { name: 'Watch this task' });
  expect(button).toHaveAttribute('aria-pressed', 'false');
  expect(button.title).toContain('Watched by: Ada');
  await act(async () => {
    fireEvent.click(button);
  });
  expect(setTaskWatching).toHaveBeenCalledWith(9, true);
  const unwatch = screen.getByRole('button', { name: 'Stop watching' });
  expect(unwatch).toHaveAttribute('aria-pressed', 'true');
  expect(unwatch.title).toContain('Ada, Can');
  await act(async () => {
    fireEvent.click(unwatch);
  });
  expect(setTaskWatching).toHaveBeenLastCalledWith(9, false);
});

test('stays hidden until the backend has enabled watching', async () => {
  jest.mocked(getTaskWatchers).mockResolvedValue({ available: false, isWatching: false, watchers: [] });
  const view = render(<TaskWatchButton taskId={9} locale="tr" />);
  await act(async () => {
    await Promise.resolve();
  });
  expect(view.container).toBeEmptyDOMElement();
});

test('reports a failed toggle without losing the current state', async () => {
  jest.mocked(getTaskWatchers).mockResolvedValue(notWatching);
  jest.mocked(setTaskWatching).mockRejectedValue(new Error('down'));
  render(<TaskWatchButton taskId={9} locale="tr" />);
  const button = await screen.findByRole('button', { name: 'Bu görevi takip et' });
  await act(async () => {
    fireEvent.click(button);
  });
  expect(screen.getByRole('alert')).toHaveTextContent('Takip durumu değiştirilemedi');
  expect(button).toHaveAttribute('aria-pressed', 'false');
});

test('reads camelCase and PascalCase payloads', () => {
  expect(normalizeWatchers({ Available: true, IsWatching: true, Watchers: [{ UserId: '3', Name: 'Ece' }] })).toEqual({
    available: true,
    isWatching: true,
    watchers: [{ userId: 3, name: 'Ece' }],
  });
  expect(normalizeWatchers(null)).toEqual({ available: false, isWatching: false, watchers: [] });
});
