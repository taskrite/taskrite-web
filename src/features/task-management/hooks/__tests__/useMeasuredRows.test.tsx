import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { rowAt, useMeasuredRows } from '../useMeasuredRows';

const original = globalThis.ResizeObserver;
class Observer {
  observe() {}
  unobserve() {}
  disconnect() {}
}
const keys = Array.from({ length: 10000 }, (_, i) => String(i + 1));
function Rows({ scope = 'one', items = keys }: { scope?: string; items?: string[] }) {
  const scrollRef = React.useRef<HTMLDivElement>(null),
    rows = useMeasuredRows(items, { scrollRef, estimate: 64, scope });
  return (
    <div ref={scrollRef} data-testid="scroll" onKeyDownCapture={rows.onKeyDown} onFocusCapture={rows.onFocusCapture}>
      <div ref={rows.contentRef as React.Ref<HTMLDivElement>}>
        {rows.rows.map(({ index }) => (
          <div key={items[index]} ref={rows.rowRef} data-virtual-row={items[index]}>
            <button>{items[index]}</button>
            <button>Edit {items[index]}</button>
          </div>
        ))}
      </div>
    </div>
  );
}
afterEach(() => {
  globalThis.ResizeObserver = original;
});
test('binary row lookup handles measured boundaries and clamps the final row', () => {
  expect([0, 39, 40, 99, 100, 999].map(value => rowAt([0, 40, 100, 160], value))).toEqual([0, 0, 1, 1, 2, 2]);
});
test('keyboard crosses an unmounted range and scope resets the pinned task', () => {
  globalThis.ResizeObserver = Observer as any;
  const view = render(<Rows />);
  expect(screen.getAllByRole('button').length).toBeLessThan(100);
  const first = screen.getByRole('button', { name: '1' });
  act(() => first.focus());
  fireEvent.keyDown(first, { key: 'End', ctrlKey: true });
  expect(document.activeElement).toBe(screen.getByRole('button', { name: '10000' }));
  fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit 9999' }));
  view.rerender(<Rows scope="other" items={keys.map(id => 'other-' + id)} />);
  expect(screen.queryByRole('button', { name: '10000' })).toBeNull();
  expect(screen.getByRole('button', { name: 'other-1' })).toBeInTheDocument();
});
test('without layout observers the full model remains keyboard accessible', () => {
  globalThis.ResizeObserver = undefined as any;
  render(<Rows items={keys.slice(0, 600)} />);
  expect(screen.getAllByRole('button')).toHaveLength(1200);
});
