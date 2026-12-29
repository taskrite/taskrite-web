import { buildBoardLanes, parseGroupBy } from '../boardLanes';
import type { Task } from '@/features/task-management/types';

const task = (id: number, extra: Partial<Task>) => ({ id, title: `T${id}`, priority: 'medium', ...extra }) as Task;
const tasks = [
  task(1, { assignee: 'Zeynep Ak', assigneeId: 2, priority: 'high' }),
  task(2, { assignee: 'Ali Veli', assigneeId: 3, priority: 'low' }),
  task(3, { priority: 'high' }),
  task(4, { assignee: 'Ali Veli', assigneeId: 3 }),
];

test('assignee lanes are alphabetical with unassigned last and count their tasks', () => {
  const lanes = buildBoardLanes(tasks, 'assignee', 'tr');
  expect(lanes.map(lane => [lane.label, lane.count])).toEqual([
    ['Ali Veli', 2],
    ['Zeynep Ak', 1],
    [expect.stringMatching(/Atanmamış|Unassigned/i), 1],
  ]);
  expect(tasks.filter(lanes[0].match).map(item => item.id)).toEqual([2, 4]);
  expect(tasks.filter(lanes[2].match).map(item => item.id)).toEqual([3]);
});

test('priority lanes follow high, medium, low and skip empty ones', () => {
  const lanes = buildBoardLanes(
    tasks.filter(item => item.priority !== 'medium'),
    'priority',
    'en',
  );
  expect(lanes.map(lane => lane.label)).toEqual(['High', 'Low']);
  expect(buildBoardLanes(tasks, 'none', 'en')).toEqual([]);
});

test('unknown grouping values fall back to none', () => {
  expect(parseGroupBy('assignee')).toBe('assignee');
  expect(parseGroupBy('epic')).toBe('none');
  expect(parseGroupBy(null)).toBe('none');
});
