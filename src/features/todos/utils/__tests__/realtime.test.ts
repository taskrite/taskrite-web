import {
  mergeSubTodoCreated,
  mergeSubTodoUpdated,
  mergeTodoCreated,
  mergeTodoUpdated,
  normalizeRealtimeSubTodo,
  normalizeRealtimeTodo,
  removeSubTodo,
  removeTodo,
} from '../realtime';
import type { Todo } from '../../types';

const todo: Todo = {
  id: 1,
  title: 'Plan release',
  priority: 'medium',
  status: 'todo',
  tags: ['release'],
  createdAt: 1,
};

describe('todo realtime helpers', () => {
  it('normalizes todo payloads from backend casing variants', () => {
    expect(
      normalizeRealtimeTodo({
        Id: 7,
        Title: 'Ship',
        Priority: 'high',
        Status: 'done',
        Tags: 'release, qa',
        CreatedAt: '2026-10-05T09:00:00Z',
        CompletedAt: '2026-10-05T10:00:00Z',
      }),
    ).toMatchObject({
      id: 7,
      title: 'Ship',
      priority: 'high',
      status: 'done',
      tags: ['release', 'qa'],
      completedAt: '2026-10-05T10:00:00Z',
    });
  });

  it('dedupes creates and upserts updates', () => {
    expect(mergeTodoCreated([todo], { ...todo, title: 'Duplicate' })).toEqual([todo]);
    expect(mergeTodoUpdated([todo], { ...todo, status: 'done' })[0]).toMatchObject({ status: 'done' });
    expect(mergeTodoUpdated([], todo)).toEqual([todo]);
  });

  it('removes deleted todos', () => {
    expect(removeTodo([todo], 1)).toEqual([]);
  });

  it('normalizes and merges subtask realtime updates', () => {
    const sub = normalizeRealtimeSubTodo({
      Id: 4,
      TodoId: 1,
      Title: 'Review',
      IsCompleted: false,
      CreatedAt: '2026-10-05T09:00:00Z',
    });
    expect(sub).toMatchObject({ id: 4, todoId: 1, title: 'Review', isCompleted: false });
    expect(mergeSubTodoCreated({}, sub!)[1]).toHaveLength(1);
    expect(mergeSubTodoCreated({ 1: [sub!] }, sub!)[1]).toHaveLength(1);
    expect(mergeSubTodoUpdated({ 1: [sub!] }, { ...sub!, isCompleted: true })[1][0].isCompleted).toBe(true);
    expect(removeSubTodo({ 1: [sub!] }, 1, 4)[1]).toEqual([]);
  });
});
