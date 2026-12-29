import { act, renderHook } from '@testing-library/react';
import { useTaskColumnMutations } from '../useTaskColumnMutations';
import { authFetch } from '@/lib/api/apiClient';
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: mockLocale }) }));
let mockLocale = 'en';
const column = { id: 1, columnName: 'todo', columnLabel: 'Todo', columnOrder: 0, status: 'todo' };
function fixture() {
  return {
    columns: [column, { ...column, id: 2 }],
    currentProductId: 1,
    user: { userId: 1 },
    columnFormData: { columnLabel: 'Draft', status: 'todo', icon: '', color: 'blue' },
    selectedColumn: column,
    renameValue: 'Renamed draft',
    renameStatus: 'todo',
    draggedColumnId: 1,
    ...Object.fromEntries(
      [
        'setColumns',
        'onTargetColumnRequired',
        'addNotification',
        'notifyModalSuccess',
        'setColumnFormData',
        'setSelectedColumn',
        'setRenameValue',
        'setRenameStatus',
        'setDraggedColumnId',
        'setDragOverColumnId',
        'setShowAddColumnModal',
        'setShowRenameColumnModal',
        'setShowDeleteColumnModal',
      ].map(key => [key, jest.fn()]),
    ),
  } as any;
}
beforeEach(() => {
  (authFetch as jest.Mock).mockReset();
  mockLocale = 'en';
});
test.each(['create', 'rename', 'delete', 'reorder'])(
  '%s 403 preserves draft/state, reports once, and never reports success',
  async action => {
    (authFetch as jest.Mock).mockResolvedValue(
      new Response(JSON.stringify({ message: 'SQL password secret' }), { status: 403 }),
    );
    const options = fixture();
    const { result } = renderHook(() => useTaskColumnMutations(options));
    await act(async () => {
      if (action === 'create') await result.current.handleSaveColumn();
      if (action === 'rename') await result.current.handleRenameColumn();
      if (action === 'delete') await result.current.handleDeleteColumn();
      if (action === 'reorder') await result.current.handleColumnDrop({ preventDefault: jest.fn() } as any, 2);
    });
    expect(options.addNotification).toHaveBeenCalledTimes(1);
    expect(options.addNotification).toHaveBeenCalledWith("You don't have permission to manage task columns.", 'error');
    expect(options.notifyModalSuccess).not.toHaveBeenCalled();
    expect(options.setColumnFormData).not.toHaveBeenCalled();
    expect(options.setRenameValue).not.toHaveBeenCalled();
    expect(options.setSelectedColumn).not.toHaveBeenCalled();
    if (action === 'reorder') {
      expect(options.setColumns).toHaveBeenLastCalledWith(options.columns);
      expect(options.setDraggedColumnId).toHaveBeenCalledWith(null);
    } else expect(options.setColumns).not.toHaveBeenCalled();
  },
);
test('Turkish denial uses task column context; abort remains silent', async () => {
  const options = fixture();
  mockLocale = 'tr';
  const { result } = renderHook(() => useTaskColumnMutations(options));
  (authFetch as jest.Mock).mockResolvedValue(new Response('{}', { status: 403 }));
  await act(async () => {
    await result.current.handleSaveColumn();
  });
  expect(options.addNotification).toHaveBeenCalledWith('Görev kolonlarını yönetmek için yetkiniz bulunmuyor.', 'error');
  (authFetch as jest.Mock).mockRejectedValue(new DOMException('cancelled', 'AbortError'));
  await act(async () => {
    await result.current.handleSaveColumn();
  });
  // The provider ignores this empty cancellation message; no draft setter runs.
  expect(options.addNotification).toHaveBeenLastCalledWith('', 'error');
  expect(options.setColumnFormData).not.toHaveBeenCalled();
});

test('a delete refused for tasks the board does not show asks for a target column', async () => {
  const options = fixture();
  const { result } = renderHook(() => useTaskColumnMutations(options));
  (authFetch as jest.Mock).mockResolvedValue(new Response('{"message":"Column has tasks"}', { status: 409 }));
  await act(async () => result.current.handleDeleteColumn());
  expect(options.onTargetColumnRequired).toHaveBeenCalledWith(1);
  expect(options.addNotification).toHaveBeenCalledWith(
    'This column has tasks. Choose a target column first.',
    'warning',
  );
  expect(options.setShowDeleteColumnModal).not.toHaveBeenCalled();
  expect(options.setColumns).not.toHaveBeenCalled();

  (authFetch as jest.Mock).mockResolvedValue(new Response('{}', { status: 200 }));
  await act(async () => result.current.handleDeleteColumn(2));
  expect(JSON.parse((authFetch as jest.Mock).mock.calls[1][1].body)).toEqual({ destinationColumnId: 2 });
  expect(options.setShowDeleteColumnModal).toHaveBeenCalledWith(false);
});
