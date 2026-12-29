import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { authFetch } from '@/lib/api/apiClient';
import { taskQueryKeys, useProductGitLabConfigsQuery, useTaskAssigneesQuery } from '../taskQueries';

jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const fetchMock = authFetch as jest.Mock;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, Wrapper };
}

beforeEach(() => fetchMock.mockReset());

test('assignee and GitLab keys live under the product so one project can be invalidated', () => {
  expect(taskQueryKeys.assignees(5)).toEqual(['task-management', 'product', 5, 'assignees']);
  expect(taskQueryKeys.gitLabConfigs(5)).toEqual(['task-management', 'product', 5, 'gitlab-configs']);
});

test('assignees come from the assignable endpoint', async () => {
  fetchMock.mockImplementation(async (url: string) =>
    url.includes('/users') ? json([{ id: 99, username: 'member' }]) : json({ users: [{ id: 1, username: 'ayse' }] }),
  );
  const { Wrapper } = wrapper();
  const { result } = renderHook(() => useTaskAssigneesQuery(5), { wrapper: Wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data?.users.map(u => u.userId)).toEqual([1]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][1]).toHaveProperty('signal');
});

test('when the assignable endpoint fails, product members are used instead', async () => {
  fetchMock.mockImplementation(async (url: string) =>
    url.endsWith('/users') ? json([{ id: 99, username: 'member' }]) : json({ message: 'unavailable' }, 503),
  );
  const { Wrapper } = wrapper();
  const { result } = renderHook(() => useTaskAssigneesQuery(5), { wrapper: Wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data?.users.map(u => u.userId)).toEqual([99]);
});

test('GitLab configs: 204 means none, and no request is made without a product', async () => {
  fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
  const { Wrapper } = wrapper();
  const none = renderHook(() => useProductGitLabConfigsQuery(null), { wrapper: Wrapper });
  expect(none.result.current.fetchStatus).toBe('idle');
  expect(fetchMock).not.toHaveBeenCalled();
  const { result } = renderHook(() => useProductGitLabConfigsQuery(5), { wrapper: Wrapper });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(result.current.data).toEqual([]);
});
