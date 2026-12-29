import { translateFor } from '@/i18n';
import React from 'react';
import { useMeasuredRows } from '../../hooks/useMeasuredRows';
import type { Task } from '../../types';

/** Dense-column pilot; mounted drop geometry belongs to the existing column body. */
export function MeasuredTaskCards({
  tasks,
  scrollRef,
  compact,
  pinned,
  visible = true,
  placeholderHeight,
  locale = 'en',
  children,
}: {
  tasks: Task[];
  scrollRef: React.RefObject<HTMLDivElement | null>;
  compact: boolean;
  pinned: readonly string[];
  visible?: boolean;
  placeholderHeight?: number;
  locale?: string;
  children: (task: Task) => React.ReactNode;
}) {
  const keys = React.useMemo(() => tasks.map(task => String(task.id)), [tasks]);
  const [allRows, setAllRows] = React.useState(false);
  const rows = useMeasuredRows(keys, {
    scrollRef,
    estimate: compact ? 112 : 140,
    pinned,
    enabled: visible && !allRows,
    minimum: 60,
  });
  // Keep the keyed measurement cache alive across horizontal content windowing.
  if (!visible)
    return (
      <div
        ref={rows.contentRef as React.Ref<HTMLDivElement>}
        aria-hidden="true"
        style={{ height: placeholderHeight || tasks.length * (compact ? 112 : 140) }}
      />
    );
  return (
    <>
      {tasks.length >= 60 && typeof ResizeObserver === 'function' && (
        <button
          type="button"
          aria-pressed={allRows}
          onMouseDown={event => event.stopPropagation()}
          onMouseUp={event => event.stopPropagation()}
          onClick={() => setAllRows(value => !value)}
          className="mb-2 rounded border px-2 py-1 text-xs text-slate-500"
        >
          {allRows
            ? translateFor(locale.startsWith('tr'), 'ui.measuredTaskCards.scrollableCards')
            : translateFor(locale.startsWith('tr'), 'ui.measuredTaskCards.showAllCards')}
        </button>
      )}
      <div
        ref={rows.contentRef as React.Ref<HTMLDivElement>}
        data-measured-cards
        data-virtual-enabled={rows.enabled}
        onKeyDownCapture={rows.onKeyDown}
        onFocusCapture={rows.onFocusCapture}
      >
        {rows.rows.map(({ index, before }) => (
          <React.Fragment key={tasks[index].id}>
            {before > 0 && <div aria-hidden="true" style={{ height: before }} />}
            <div
              data-virtual-row={String(tasks[index].id)}
              ref={rows.rowRef}
              style={{ paddingBottom: compact ? 6 : 8 }}
            >
              {children(tasks[index])}
            </div>
          </React.Fragment>
        ))}
        {rows.tail > 0 && <div aria-hidden="true" style={{ height: rows.tail }} />}
      </div>
    </>
  );
}
