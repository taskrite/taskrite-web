import React from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { createServer, Server } from 'http';
import { AddressInfo } from 'net';
import { fetchTaskForTimeEntry } from '../../api/clockworkApi';
import { useClockworkTasks } from '../useClockworkTasks';
let mockPort = 0;
jest.mock('@/lib/api/apiClient', () => ({
  authFetch: (url: string) =>
    new Promise((resolve, reject) => {
      const http = require('http');
      const id = Number(url.split('/').pop());
      http
        .get(`http://127.0.0.1:${mockPort}/tasks/${id}`, (response: any) => {
          let data = '';
          response.on('data', (chunk: any) => (data += chunk));
          response.on('end', () =>
            resolve({
              ok: true,
              status: 200,
              headers: { get: () => 'application/json' },
              json: async () => JSON.parse(data),
            }),
          );
        })
        .on('error', reject);
    }),
}));
function useBefore(entries: any[], currentProductId: number) {
  const [tasks, setTasks] = React.useState(new Map<number, any>());
  React.useEffect(() => {
    const taskIds = Array.from(
      new Set(entries.map(entry => entry.taskId).filter((taskId): taskId is number => Boolean(taskId))),
    );
    const missingTaskIds = taskIds.filter(taskId => !tasks.has(taskId));
    if (!currentProductId || missingTaskIds.length === 0) return;

    let isMounted = true;
    const loadTasks = async () => {
      const pairs = await Promise.all(
        missingTaskIds.map(async taskId => {
          const task = await fetchTaskForTimeEntry(taskId, currentProductId);
          return task ? ([taskId, task] as const) : null;
        }),
      );
      if (!isMounted) return;
      setTasks(current => {
        const next = new Map(current);
        pairs.forEach(pair => {
          if (pair) next.set(pair[0], pair[1]);
        });
        return next;
      });
    };

    void loadTasks();
    return () => {
      isMounted = false;
    };
  }, [currentProductId, entries, tasks]);

  return tasks;
}
let server: Server,
  count = 0,
  bytes = 0;
beforeAll(async () => {
  server = createServer((request, response) => {
    count++;
    const body = JSON.stringify({
      id: Number(request.url!.split('/').pop()),
      title: 'Synthetic task',
      status: 'open',
      priority: 'medium',
    });
    bytes += Buffer.byteLength(body);
    response.setHeader('Content-Type', 'application/json');
    response.end(body);
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  mockPort = (server.address() as AddressInfo).port;
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) => server.close(error => (error ? reject(error) : resolve())));
});
test.each([10, 50, 100, 500])(
  'loopback HTTP comparison for %i entries',
  async size => {
    count = bytes = 0;
    const entries = Array.from({ length: size }, (_, i) => ({ taskId: i + 1 }));
    const before = renderHook(() => useBefore(entries, 1));
    await waitFor(() => expect(before.result.current.size).toBe(size), { timeout: 15000 });
    before.unmount();
    const baseline = { httpRequests: count, responseBodyBytes: bytes };
    count = bytes = 0;
    const after = renderHook(() =>
      useClockworkTasks(
        entries.slice(0, 10).map(e => e.taskId),
        1,
        'u:a',
      ),
    );
    await waitFor(() => expect(after.result.current.size).toBe(10));
    after.unmount();
    expect(count).toBe(10);
    console.log(
      'WAVE2A_HTTP',
      JSON.stringify({
        entries: size,
        visible: 10,
        before: baseline,
        after: { httpRequests: count, responseBodyBytes: bytes },
        transport: 'owned loopback synthetic HTTP; substituted authFetch; real task normalization; no backend/SQL',
      }),
    );
  },
  20000,
);
