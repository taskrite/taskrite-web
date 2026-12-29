import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ChatTaskKeyLink } from '../ChatTaskKeyLink';
import { resetChatTaskPreviewCache } from '../../../api/taskPreview';
import { getTaskDetail } from '@/features/task-management/api/taskApi';
import { authFetch } from '@/lib/api/apiClient';

jest.mock('@/features/task-management/api/taskApi', () => ({ getTaskDetail: jest.fn() }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));

beforeEach(() => {
  jest.useFakeTimers();
  resetChatTaskPreviewCache();
  (getTaskDetail as jest.Mock).mockReset();
  (authFetch as jest.Mock).mockReset();
});
afterEach(() => jest.useRealTimers());

test('shows the board column, priority and assignee after a short hover and loads the task once', async () => {
  (getTaskDetail as jest.Mock).mockResolvedValue({
    id: 3,
    productId: 1,
    productColumnId: 7,
    title: 'Fix tax total',
    status: 'todo',
    priority: 'low',
    assignee: 'Deniz Kaya',
  });
  (authFetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => [{ Id: 7, ColumnLabel: 'Review' }] });
  const onNavigate = jest.fn();
  render(<ChatTaskKeyLink id={3} label="AM-3" href="/crm/task/AM-3" locale="en" onNavigate={onNavigate} />);

  const link = screen.getByRole('link', { name: 'AM-3' });
  fireEvent.mouseEnter(link.parentElement!);
  expect(screen.queryByRole('tooltip')).toBeNull();
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
  expect(await screen.findByText('Fix tax total')).toBeInTheDocument();
  expect(screen.getByText('Review')).toBeInTheDocument();
  expect(screen.getByText('Deniz Kaya')).toBeInTheDocument();
  expect(link).toHaveAttribute('aria-describedby');

  fireEvent.mouseLeave(link.parentElement!);
  fireEvent.mouseEnter(link.parentElement!);
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
  expect(getTaskDetail).toHaveBeenCalledTimes(1);

  fireEvent.click(link);
  expect(onNavigate).toHaveBeenCalledWith('/crm/task/AM-3');
});

test('says the task is unavailable when it cannot be loaded', async () => {
  (getTaskDetail as jest.Mock).mockRejectedValue(new Error('403'));
  render(<ChatTaskKeyLink id={9} label="AM-9" href="/crm/task/AM-9" locale="en" onNavigate={jest.fn()} />);
  fireEvent.focus(screen.getByRole('link', { name: 'AM-9' }));
  await act(async () => {
    jest.advanceTimersByTime(300);
  });
  expect(await screen.findByRole('tooltip')).toBeInTheDocument();
});
