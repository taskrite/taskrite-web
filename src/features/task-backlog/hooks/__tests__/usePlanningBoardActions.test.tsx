import { act, renderHook } from '@testing-library/react';
import type { TaskItem } from '@/features/task-management';
import { saveBacklogOrder } from '../../api/saveBacklogOrder';
import type { SprintSection } from '../../types';
import { readBacklogQuery } from '../../utils/backlogNavigationState';
import { usePlanningGroupState } from '../useBacklogTaskState';
import { usePlanningBoardActions } from '../usePlanningBoardActions';
import { useProductScope } from '../useProductScope';
import { useTaskDrag } from '../useTaskDrag';
import { useTaskSelection } from '../useTaskSelection';

const mockAddNotification = jest.fn();
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));
jest.mock('@/context/NotificationContext', () => ({
  useNotification: () => ({ addNotification: mockAddNotification }),
}));
jest.mock('../../api/saveBacklogOrder', () => ({ saveBacklogOrder: jest.fn() }));

const PRODUCT_ID = 7;
const task = (id: number) => ({ id, productId: PRODUCT_ID, title: `Task ${id}`, sprintIds: [] }) as unknown as TaskItem;
const section = (id: string, sprintId: number | null, status: string): SprintSection => ({
  id,
  sprintId,
  title: id,
  subtitle: '',
  status,
});
const backlog = section('backlog', null, 'backlog');
const sprint = section('sprint-3', 3, 'planned');
const closedSprint = section('sprint-4', 4, 'completed');

const assignSprints = jest.fn();
const readSnapshot = jest.fn();
const setSaving = jest.fn();

function renderBoard() {
  const hook = renderHook(
    ({ productId }) => {
      const view = readBacklogQuery('');
      const groups = usePlanningGroupState();
      const drag = useTaskDrag();
      const actions = usePlanningBoardActions({
        productId,
        productScope: useProductScope(productId),
        view,
        sprints: [],
        planningSections: [backlog, sprint, closedSprint],
        planningGroups: groups,
        readSnapshot,
        selection: useTaskSelection(view),
        drag,
        saving: false,
        setSaving,
        assignSprints,
        moveTasks: jest.fn(),
        refreshTasks: jest.fn(),
      });
      return { groups, drag, actions };
    },
    { initialProps: { productId: PRODUCT_ID } },
  );
  act(() =>
    hook.result.current.groups.applySnapshot({
      tasks: { [backlog.id]: [task(1), task(2), task(3)], [sprint.id]: [] },
      totals: { [backlog.id]: 3, [sprint.id]: 0 },
      pages: { [backlog.id]: 1, [sprint.id]: 1 },
    }),
  );
  const ids = (target: SprintSection) => hook.result.current.groups.tasks[target.id].map(item => item.id);
  const drop = async (taskId: number, target: SprintSection, targetTaskId?: number) => {
    act(() => hook.result.current.drag.start(taskId, backlog.id));
    let done!: Promise<void>;
    act(() => {
      done = hook.result.current.actions.dropOnSection(target, targetTaskId);
    });
    return { finish: () => act(() => done) };
  };
  return { ...hook, ids, drop, totals: () => hook.result.current.groups.totals };
}

beforeEach(() => {
  jest.resetAllMocks();
  readSnapshot.mockResolvedValue(null);
});

test('a drop on another section shows at once and is put back when the server refuses it', async () => {
  let refuse!: (error: Error) => void;
  assignSprints.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
  const board = renderBoard();

  const { finish } = await board.drop(2, sprint);
  expect(board.ids(backlog)).toEqual([1, 3]);
  expect(board.ids(sprint)).toEqual([2]);
  expect(board.totals()).toEqual({ backlog: 2, 'sprint-3': 1 });

  refuse(new Error('refused'));
  await finish();
  expect(board.ids(backlog)).toEqual([1, 2, 3]);
  expect(board.ids(sprint)).toEqual([]);
  expect(board.totals()).toEqual({ backlog: 3, 'sprint-3': 0 });
  expect(mockAddNotification).toHaveBeenCalledWith(expect.any(String), 'error');
  expect(setSaving).toHaveBeenLastCalledWith(false);
});

test('a refused move does not touch the board of a product opened in the meantime', async () => {
  let refuse!: (error: Error) => void;
  assignSprints.mockReturnValue(new Promise((_, reject) => (refuse = reject)));
  const board = renderBoard();
  const { finish } = await board.drop(2, sprint);

  board.rerender({ productId: PRODUCT_ID + 1 });
  refuse(new Error('refused'));
  await finish();
  expect(board.ids(sprint)).toEqual([2]);
  expect(mockAddNotification).not.toHaveBeenCalled();
});

test('a failed reorder restores the order and then asks the server what it holds', async () => {
  let fail!: (error: Error) => void;
  (saveBacklogOrder as jest.Mock).mockReturnValue(new Promise((_, reject) => (fail = reject)));
  const board = renderBoard();

  const { finish } = await board.drop(3, backlog, 1);
  expect(board.ids(backlog)).toEqual([3, 1, 2]);
  expect(saveBacklogOrder).toHaveBeenCalledWith(expect.objectContaining({ productId: PRODUCT_ID, movedTaskId: 3 }));

  fail(new Error('offline'));
  await finish();
  expect(board.ids(backlog)).toEqual([1, 2, 3]);
  expect(mockAddNotification).toHaveBeenCalledWith(expect.any(String), 'error');
  expect(readSnapshot).toHaveBeenCalledTimes(1);
});

test('nothing can be dropped on a completed sprint', async () => {
  const board = renderBoard();
  const { finish } = await board.drop(1, closedSprint);
  await finish();
  expect(assignSprints).not.toHaveBeenCalled();
  expect(board.ids(backlog)).toEqual([1, 2, 3]);
});
