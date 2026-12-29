import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MeasuredTaskCards } from '../MeasuredTaskCards';
import type { Task } from '@/features/task-management/types';
test('full-card access remains available without dropping model items or task identity', () => {
  const original = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as any;
  try {
    const tasks = Array.from({ length: 600 }, (_, i) => ({ id: i + 1, title: 'Task ' + (i + 1) }) as Task),
      open = jest.fn();
    function Harness() {
      const scrollRef = React.useRef<HTMLDivElement>(null);
      return (
        <div ref={scrollRef}>
          <MeasuredTaskCards tasks={tasks} scrollRef={scrollRef} compact={false} pinned={[]}>
            {task => <button onClick={() => open(task)}>{task.title}</button>}
          </MeasuredTaskCards>
        </div>
      );
    }
    render(<Harness />);
    expect(screen.getAllByRole('button').length).toBeLessThan(100);
    fireEvent.click(screen.getByRole('button', { name: 'Show all cards' }));
    expect(screen.getAllByRole('button')).toHaveLength(601);
    fireEvent.click(screen.getByRole('button', { name: 'Task 600' }));
    expect(open).toHaveBeenCalledWith(tasks[599]);
    fireEvent.click(screen.getByRole('button', { name: 'Scrollable cards' }));
    expect(screen.getAllByRole('button').length).toBeLessThan(100);
    expect(tasks).toHaveLength(600);
  } finally {
    globalThis.ResizeObserver = original;
  }
});
