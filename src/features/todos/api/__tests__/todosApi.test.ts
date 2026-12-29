import { authFetch } from '@/lib/api/apiClient';
import { deleteSubTodoById, deleteTodoById, fetchSubTodos, mapTodo, updateSubTodo } from '../todosApi';

jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const request = authFetch as jest.Mock;
beforeEach(() => request.mockReset());

test.each([
  ['task deletion', () => deleteTodoById(1)],
  ['checklist fetch', () => fetchSubTodos(1)],
  ['checklist toggle', () => updateSubTodo(1, 2, true)],
  ['checklist deletion', () => deleteSubTodoById(1, 2)],
])('%s rejects HTTP errors so callers can retain or roll back data', async (_, operation) => {
  request.mockResolvedValue({ ok: false, status: 403 });
  await expect(operation()).rejects.toThrow();
});

test('an empty checklist is only returned by a successful request', async () => {
  request.mockResolvedValue({ ok: true, json: async () => [] });
  await expect(fetchSubTodos(1)).resolves.toEqual([]);
});

test('API mapper preserves date-only deadlines and normalizes legacy created timestamps', () => {
  const todo = mapTodo({
    id: 1,
    title: 'Task',
    status: 'todo',
    priority: 'low',
    dueDate: '2026-11-09',
    createdAt: '2026-11-09 00:10:00',
    tags: 'one, two',
  });
  expect(todo.createdAt).toBe(Date.parse('2026-11-08T21:10:00Z'));
  expect(todo.dueDate).toBe('2026-11-09');
  expect(todo.tags).toEqual(['one', 'two']);
});
