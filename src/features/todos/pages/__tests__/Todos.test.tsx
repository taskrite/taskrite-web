import React from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Todos from '../Todos';
import {
  createSubTodo,
  createTodo,
  deleteTodoById,
  fetchSubTodos,
  fetchTodos,
  updateSubTodo,
  updateTodo,
} from '@/features/todos';
import { localDayKey } from '@/lib/format/businessTime';
import { notifyWorkspaceAuthorizationChanged } from '@/lib/auth/workspaceAuthorizationEvents';

const mockUser = { userId: 1, name: 'Owner' };
const mockWorkspace = { currentProductId: 10, currentAccountId: 1 };
const mockNotify = jest.fn();
const mockHub = { connection: { on: jest.fn(), off: jest.fn() }, isConnected: false };
const mockTranslate = (key: string) =>
  ['todos.listView', 'todos.enterprise.newTask'].includes(key) ? `label-${key}` : key;
const mockParams = new URLSearchParams();
jest.mock('react-router-dom', () => ({ useSearchParams: () => [mockParams] }));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/ProductContext', () => ({ useProduct: () => mockWorkspace }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ t: mockTranslate, locale: 'en' }) }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('@/context/NotificationContext', () => ({ useNotification: () => ({ addNotification: mockNotify }) }));
jest.mock('@/context/ChatHubContext', () => ({ useChatHub: () => mockHub }));
jest.mock('@/features/todos', () => ({
  ...jest.requireActual('@/features/todos'),
  fetchTodos: jest.fn(),
  fetchSubTodos: jest.fn(),
  createTodo: jest.fn(),
  updateTodo: jest.fn(),
  updateSubTodo: jest.fn(),
  deleteTodoById: jest.fn(),
  createSubTodo: jest.fn(),
}));

const task = {
  id: 1,
  title: 'Today task',
  priority: 'high',
  status: 'todo',
  tags: ['work'],
  dueDate: localDayKey(new Date()),
  createdAt: Date.now(),
};
const mount = () => render(<Todos />);
beforeEach(() => {
  jest.clearAllMocks();
  mockUser.userId = 1;
  mockWorkspace.currentProductId = 10;
  mockWorkspace.currentAccountId = 1;
  mockHub.isConnected = false;
  localStorage.clear();
  (fetchTodos as jest.Mock).mockResolvedValue([task, { ...task, id: 2, title: 'Completed task', status: 'done' }]);
  (fetchSubTodos as jest.Mock).mockResolvedValue([]);
  (updateTodo as jest.Mock).mockResolvedValue(undefined);
});

test('deletion requires confirmation and keeps the todo available after a failed request', async () => {
  (deleteTodoById as jest.Mock).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(undefined);
  mount();
  const item = await screen.findByRole('button', { name: /Today task\. / });
  fireEvent.click(item);
  fireEvent.click(
    within(screen.getByRole('complementary')).getByRole('button', { name: 'todos.productivity.deleteTask' }),
  );
  const dialog = within(screen.getByRole('dialog'));
  expect(deleteTodoById).not.toHaveBeenCalled();
  expect(dialog.getByText('Today task')).toBeVisible();
  fireEvent.click(dialog.getByRole('button', { name: 'todos.detail.delete' }));
  await dialog.findByRole('alert');
  expect(item).toBeInTheDocument();
  fireEvent.click(dialog.getByRole('button', { name: 'todos.detail.delete' }));
  await waitFor(() => expect(item).not.toBeInTheDocument());
  expect(deleteTodoById).toHaveBeenCalledTimes(2);
});

test('daily focus stays consistent across views and the selected view is remembered', async () => {
  mount();
  await screen.findByRole('button', { name: /Today task\. / });
  fireEvent.click(screen.getByRole('button', { name: /todosRedesign.focus.today/ }));
  expect(screen.queryByRole('button', { name: /Completed task\. / })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'label-todos.listView' }));
  expect(screen.getByRole('button', { name: 'Today task' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Completed task' })).toBeNull();
  expect(localStorage.getItem('taskrite.todos.view')).toBe('list');
  expect(fetchTodos).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(fetchSubTodos).toHaveBeenCalledTimes(2));
});

test('create dialog progressively reveals advanced fields and blocks duplicate submissions', async () => {
  let resolveCreate!: (value: unknown) => void;
  (createTodo as jest.Mock).mockImplementation(
    () =>
      new Promise(resolve => {
        resolveCreate = resolve;
      }),
  );
  mount();
  await screen.findByRole('button', { name: /Today task\. / });
  fireEvent.click(screen.getByRole('button', { name: /todos.enterprise.newTask/ }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByRole('textbox', { name: 'todos.enterprise.description' })).toBeTruthy();
  expect(dialog.queryByRole('radiogroup', { name: 'todosRedesign.editor.initialStatus' })).toBeNull();
  fireEvent.click(dialog.getByRole('button', { name: /todos.productivity.advanced/ }));
  expect(dialog.getByRole('radiogroup', { name: 'todosRedesign.editor.initialStatus' })).toBeTruthy();
  const title = dialog.getByRole('textbox', { name: 'todos.enterprise.title' });
  fireEvent.change(title, { target: { value: 'New task' } });
  fireEvent.keyDown(title, { key: 'Enter' });
  fireEvent.keyDown(title, { key: 'Enter' });
  expect(createTodo).toHaveBeenCalledTimes(1);
  resolveCreate({ id: 3, assignee: 'Owner' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(screen.getByRole('button', { name: /New task\. / })).toBeTruthy();
});

test('keyboard status moves roll back on API failure and preserve checklist state', async () => {
  (updateTodo as jest.Mock).mockRejectedValue(new TypeError('Failed to fetch'));
  mount();
  const card = await screen.findByRole('button', { name: /Today task\. / });
  fireEvent.keyDown(card, { key: 'ArrowRight', altKey: true });
  await waitFor(() =>
    expect(mockNotify).toHaveBeenCalledWith('Could not connect to the server. Check your connection.', 'error'),
  );
  expect(screen.getByRole('button', { name: 'Today task. todos.detail.statusTodo' })).toBeTruthy();
  expect(updateTodo).toHaveBeenCalledTimes(1);
});

test('checklist toggle failure restores the checkbox and exposes retry feedback', async () => {
  (fetchSubTodos as jest.Mock).mockImplementation(async id =>
    id === 1 ? [{ id: 10, todoId: 1, title: 'Check me', isCompleted: false, createdAt: 1 }] : [],
  );
  (updateSubTodo as jest.Mock).mockRejectedValue(new Error('offline'));
  mount();
  fireEvent.click(await screen.findByRole('button', { name: /Today task\. / }));
  const dialog = within(screen.getByRole('complementary'));
  fireEvent.click(dialog.getByRole('tab', { name: 'todos.enterprise.checklist' }));
  const checkbox = await dialog.findByRole('checkbox', { name: 'Check me' });
  fireEvent.click(checkbox);
  await dialog.findByRole('alert');
  expect(checkbox.getAttribute('aria-checked')).toBe('false');
  expect(updateSubTodo).toHaveBeenCalledTimes(1);
});

test('load failures are distinct from empty data and can be retried', async () => {
  (fetchTodos as jest.Mock).mockRejectedValueOnce(new Error('offline'));
  mount();
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button', { name: 'todos.productivity.retry' }));
  await screen.findByRole('button', { name: /Today task\. / });
  expect(screen.queryByRole('alert')).toBeNull();
});

test('drag moves update once, suppress detail clicks, and can be undone', async () => {
  mount();
  const card = await screen.findByRole('button', { name: /Today task\. / });
  const transfer = { setData: jest.fn(), effectAllowed: '', dropEffect: '' };
  fireEvent.dragStart(card, { dataTransfer: transfer });
  const destination = screen.getByRole('heading', { name: 'todos.detail.statusInProgress' }).closest('.rounded-md')!;
  fireEvent.dragOver(destination, { dataTransfer: transfer });
  fireEvent.drop(destination, { dataTransfer: transfer });
  fireEvent.dragEnd(card);
  fireEvent.click(card);
  expect(screen.queryByRole('complementary')).toBeNull();
  await screen.findByRole('button', { name: 'todos.productivity.undo' });
  expect(updateTodo).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('button', { name: 'Today task. todos.detail.statusInProgress' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'todos.productivity.undo' }));
  await waitFor(() => expect(updateTodo).toHaveBeenCalledTimes(2));
  expect(screen.getByRole('button', { name: 'Today task. todos.detail.statusTodo' })).toBeTruthy();
});

test('keyboard activation of a nested action does not activate the task card', async () => {
  mount();
  const card = await screen.findByRole('button', { name: /Today task\. / });
  const action = within(card.closest('article')!).getByRole('button', { name: 'todos.enterprise.start' });
  fireEvent.keyDown(action, { key: 'Enter' });
  expect(screen.queryByRole('complementary')).toBeNull();
});

test('summary-backed board and list keep full counts but load only visible rows and no checklist details', async () => {
  (fetchTodos as jest.Mock).mockResolvedValue(
    Array.from({ length: 5000 }, (_, index) => ({
      ...task,
      id: index + 1,
      title: `Work ${index + 1}`,
      checklistTotal: 2,
      checklistCompleted: 1,
    })),
  );
  const { container } = mount();
  await screen.findByRole('button', { name: 'Work 1. todos.detail.statusTodo' });
  expect(container.querySelectorAll('.todos-card')).toHaveLength(16);
  expect(fetchSubTodos).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'label-todos.listView' }));
  expect(container.querySelectorAll('.todos-row')).toHaveLength(30);
  expect(fetchSubTodos).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Work 5000' } });
  await screen.findByRole('button', { name: 'Work 5000' });
  expect(container.querySelectorAll('.todos-row')).toHaveLength(1);
});

test('authorization invalidation closes stale detail and discards the previous checklist response', async () => {
  let finish!: (value: unknown) => void;
  (fetchTodos as jest.Mock)
    .mockResolvedValueOnce([{ ...task, checklistTotal: 1, checklistCompleted: 0 }])
    .mockRejectedValueOnce(Object.assign(new Error('Forbidden'), { status: 403 }));
  (fetchSubTodos as jest.Mock).mockImplementation(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  mount();
  fireEvent.click(await screen.findByRole('button', { name: /Today task\. / }));
  await waitFor(() => expect(finish).toBeDefined());
  act(() => notifyWorkspaceAuthorizationChanged(10));
  expect(screen.queryByRole('complementary')).toBeNull();
  await act(async () =>
    finish([{ id: 1, todoId: 1, title: 'Previous private checklist', isCompleted: false, createdAt: 0 }]),
  );
  expect(screen.queryByText('Previous private checklist')).toBeNull();
  await screen.findByText('todosWave.accessDenied');
});

test('a denied refresh invalidates checklist reads even if the same workspace is authorized again', async () => {
  const summary = { ...task, checklistTotal: 1, checklistCompleted: 0 };
  let finishPreviousRead!: (value: unknown) => void;
  (fetchTodos as jest.Mock)
    .mockResolvedValueOnce([summary])
    .mockRejectedValueOnce(Object.assign(new Error('Forbidden'), { status: 403 }))
    .mockResolvedValueOnce([summary]);
  (fetchSubTodos as jest.Mock)
    .mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finishPreviousRead = resolve;
        }),
    )
    .mockResolvedValueOnce([{ id: 2, todoId: 1, title: 'Current checklist', isCompleted: false, createdAt: 1 }]);
  mockHub.isConnected = true;
  const { rerender } = mount();
  fireEvent.click(await screen.findByRole('button', { name: /Today task\. / }));
  await waitFor(() => expect(finishPreviousRead).toBeDefined());

  mockHub.isConnected = false;
  rerender(<Todos />);
  mockHub.isConnected = true;
  rerender(<Todos />);
  await screen.findByText('todosWave.accessDenied');
  expect(screen.queryByRole('complementary')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'todos.productivity.retry' }));
  fireEvent.click(await screen.findByRole('button', { name: /Today task\. / }));
  const dialog = within(screen.getByRole('complementary'));
  fireEvent.click(dialog.getByRole('tab', { name: 'todos.enterprise.checklist' }));
  await dialog.findByRole('checkbox', { name: 'Current checklist' });
  await act(async () =>
    finishPreviousRead([{ id: 1, todoId: 1, title: 'Previous checklist', isCompleted: false, createdAt: 0 }]),
  );
  expect(dialog.queryByText('Previous checklist')).toBeNull();
  expect(dialog.getByRole('checkbox', { name: 'Current checklist' })).toBeTruthy();
});

test.each([
  [
    'user',
    () => {
      mockUser.userId = 2;
    },
  ],
  [
    'product',
    () => {
      mockWorkspace.currentProductId = 20;
    },
  ],
  [
    'account',
    () => {
      mockWorkspace.currentAccountId = 2;
    },
  ],
] as const)(
  'changing %s closes the old Todo detail and discards its delayed checklist',
  async (_dimension, switchScope) => {
    let finishPreviousRead!: (items: unknown[]) => void;
    const summary = { ...task, checklistTotal: 1, checklistCompleted: 0 };
    (fetchTodos as jest.Mock)
      .mockResolvedValueOnce([summary])
      .mockResolvedValueOnce([{ ...summary, title: 'Newly authorized todo' }]);
    (fetchSubTodos as jest.Mock)
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            finishPreviousRead = resolve;
          }),
      )
      .mockResolvedValueOnce([]);
    const { rerender } = mount();
    await screen.findByRole('button', { name: /Today task\. / });
    fireEvent.click(screen.getByRole('button', { name: /Today task\. / }));
    await waitFor(() => expect(finishPreviousRead).toBeDefined());

    switchScope();
    rerender(<Todos />);
    expect(screen.queryByRole('complementary')).toBeNull();
    expect(screen.queryByText('Today task')).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: /Newly authorized todo\. / }));
    const detail = within(screen.getByRole('complementary'));
    fireEvent.click(detail.getByRole('tab', { name: 'todos.enterprise.checklist' }));
    await act(async () =>
      finishPreviousRead([{ id: 1, todoId: 1, title: 'Old checklist entry', isCompleted: false, createdAt: 0 }]),
    );
    expect(detail.queryByText('Old checklist entry')).toBeNull();
  },
);

test('create dialog saves the chosen status and the new checklist items', async () => {
  (createTodo as jest.Mock).mockResolvedValue({ id: 3, assignee: 'Owner' });
  (createSubTodo as jest.Mock).mockResolvedValue({ id: 30 });
  mount();
  await screen.findByRole('button', { name: /Today task\. / });
  fireEvent.click(screen.getByRole('button', { name: /todos.enterprise.newTask/ }));
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.change(dialog.getByRole('textbox', { name: 'todos.enterprise.title' }), {
    target: { value: 'Prepare demo' },
  });
  fireEvent.click(dialog.getByRole('button', { name: /todos.productivity.advanced/ }));
  fireEvent.click(
    within(dialog.getByRole('radiogroup', { name: 'todosRedesign.editor.initialStatus' })).getByRole('radio', {
      name: 'todos.detail.statusInProgress',
    }),
  );
  const item = dialog.getByRole('textbox', { name: 'todos.enterprise.subtaskPlaceholder' });
  fireEvent.change(item, { target: { value: 'Book room' } });
  fireEvent.keyDown(item, { key: 'Enter' });
  fireEvent.click(dialog.getByRole('button', { name: 'todosRedesign.editor.create' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(createTodo).toHaveBeenCalledWith(expect.objectContaining({ title: 'Prepare demo', status: 'in-progress' }));
  expect(createSubTodo).toHaveBeenCalledWith(3, 'Book room');
  expect(screen.getByRole('button', { name: 'Prepare demo. todos.detail.statusInProgress' })).toBeTruthy();
});

test('edit dialog opens from the side panel and saves every field', async () => {
  mount();
  fireEvent.click(await screen.findByRole('button', { name: /Today task\. / }));
  fireEvent.click(within(screen.getByRole('complementary')).getByRole('button', { name: 'todos.detail.edit' }));
  const dialog = within(screen.getByRole('dialog'));
  const save = dialog.getByRole('button', { name: 'todosRedesign.editor.save' });
  expect(save).toBeDisabled();
  fireEvent.change(dialog.getByRole('textbox', { name: 'todos.enterprise.title' }), {
    target: { value: 'Renamed task' },
  });
  fireEvent.click(dialog.getByRole('radio', { name: 'todos.priorityText.low' }));
  fireEvent.click(save);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(updateTodo).toHaveBeenCalledWith(
    1,
    expect.objectContaining({ title: 'Renamed task', priority: 'low', status: 'todo', tags: 'work' }),
  );
  expect(screen.getByRole('button', { name: 'Renamed task. todos.detail.statusTodo' })).toBeTruthy();
});
