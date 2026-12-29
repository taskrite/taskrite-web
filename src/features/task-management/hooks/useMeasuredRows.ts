import React from 'react';

const focusable =
  'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]';

export function rowAt(offsets: readonly number[], position: number) {
  let low = 0,
    high = Math.max(0, offsets.length - 2);
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (offsets[middle] <= position) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** Measured, keyed rows. The complete model stays with the caller; only DOM is windowed. */
export function useMeasuredRows(
  keys: readonly string[],
  options: {
    scrollRef: React.RefObject<HTMLDivElement | null>;
    estimate: number;
    enabled?: boolean;
    scope?: string;
    pinned?: readonly string[];
    minimum?: number;
  },
) {
  const { scrollRef, estimate, scope = '', pinned = [] } = options;
  // SSR and environments without layout observers retain the complete accessible DOM.
  const enabled =
    options.enabled !== false && keys.length >= (options.minimum ?? 500) && typeof ResizeObserver === 'function';
  const contentRef = React.useRef<HTMLElement | null>(null);
  const nodes = React.useRef(new Map<string, HTMLElement>());
  const sizes = React.useRef(new Map<string, number>());
  const observer = React.useRef<ResizeObserver | null>(null);
  const [revision, refresh] = React.useReducer(value => value + 1, 0);
  const [position, setPosition] = React.useState({ top: 0, height: 720 });
  const [focused, setFocused] = React.useState<string | null>(null);
  const pendingFocus = React.useRef<{ key: string; last: boolean } | null>(null);
  const offsets = React.useMemo(() => {
    const result = [0];
    for (const key of keys) result.push(result[result.length - 1] + (sizes.current.get(key) ?? estimate));
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- revision bumps when the measured sizes ref changes
  }, [keys, estimate, revision]);
  const current = React.useRef({ keys, offsets });
  React.useLayoutEffect(() => {
    current.current = { keys, offsets };
  }, [keys, offsets]);
  const contentOffset = React.useCallback(() => {
    const viewport = scrollRef.current,
      content = contentRef.current;
    return viewport && content
      ? viewport.scrollTop +
          content.getBoundingClientRect().top -
          viewport.getBoundingClientRect().top -
          viewport.clientTop
      : 0;
  }, [scrollRef]);
  const updatePosition = React.useCallback(() => {
    const viewport = scrollRef.current;
    if (!viewport) return;
    const top = Math.max(0, viewport.scrollTop - contentOffset()),
      height = viewport.clientHeight;
    setPosition(previous => (previous.top === top && previous.height === height ? previous : { top, height }));
  }, [scrollRef, contentOffset]);

  React.useLayoutEffect(() => {
    sizes.current.clear();
    setFocused(null);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    refresh();
  }, [scope, scrollRef]);

  React.useEffect(() => {
    // A dense column may own the viewport in its parent. Parent refs are attached
    // after child layout effects, so subscribe after the entire commit.
    if (!enabled) return;
    const viewport = scrollRef.current;
    if (!viewport) return;
    let frame = 0,
      width = viewport.clientWidth;
    const pending = new Map<string, number>();
    const flush = () => {
      frame = 0;
      const model = current.current,
        anchor = rowAt(model.offsets, Math.max(0, viewport.scrollTop - contentOffset()));
      let correction = 0,
        changed = false;
      for (const [key, height] of pending) {
        const old = sizes.current.get(key) ?? estimate;
        if (Math.abs(old - height) < 0.5) continue;
        sizes.current.set(key, height);
        changed = true;
        const index = model.keys.indexOf(key);
        if (index >= 0 && index < anchor) correction += height - old;
      }
      pending.clear();
      if (correction) viewport.scrollTop += correction;
      if (changed) refresh();
      updatePosition();
    };
    const resize = new ResizeObserver(entries => {
      for (const entry of entries) {
        if (entry.target === viewport) {
          if (Math.abs(viewport.clientWidth - width) > 1) {
            const model = current.current,
              offset = contentOffset(),
              top = Math.max(0, viewport.scrollTop - offset);
            const anchor = rowAt(model.offsets, top);
            width = viewport.clientWidth;
            sizes.current.clear();
            viewport.scrollTop = offset + anchor * estimate + top - model.offsets[anchor];
            refresh();
          }
        } else {
          const node = entry.target as HTMLElement,
            key = node.dataset.virtualRow;
          if (key) pending.set(key, node.getBoundingClientRect().height);
        }
      }
      if (!frame) frame = requestAnimationFrame(flush);
    });
    observer.current = resize;
    resize.observe(viewport);
    nodes.current.forEach(node => resize.observe(node));
    viewport.addEventListener('scroll', updatePosition, { passive: true });
    updatePosition();
    return () => {
      resize.disconnect();
      observer.current = null;
      cancelAnimationFrame(frame);
      viewport.removeEventListener('scroll', updatePosition);
    };
  }, [enabled, estimate, contentOffset, scrollRef, updatePosition]);

  const previousModel = React.useRef({ keys, offsets });
  React.useLayoutEffect(() => {
    const previous = previousModel.current;
    if (enabled && previous.keys !== keys && previous.keys.length && scrollRef.current) {
      const viewport = scrollRef.current,
        top = Math.max(0, viewport.scrollTop - contentOffset());
      const anchor = rowAt(previous.offsets, top),
        key = previous.keys[anchor],
        next = keys.indexOf(key);
      // Preserve the visible task across ordered inserts/removals, reset deliberate reordering.
      const index = new Map(previous.keys.map((id, i) => [id, i]));
      let last = -1,
        reordered = false;
      for (const id of keys) {
        const old = index.get(id);
        if (old === undefined) continue;
        if (old < last) {
          reordered = true;
          break;
        }
        last = old;
      }
      if (reordered) viewport.scrollTop = 0;
      else if (next >= 0) viewport.scrollTop += offsets[next] - previous.offsets[anchor];
      const retained = new Set(keys);
      for (const id of sizes.current.keys()) if (!retained.has(id)) sizes.current.delete(id);
      if (focused && !retained.has(focused)) setFocused(null);
    }
    previousModel.current = { keys, offsets };
    updatePosition();
  }, [keys, offsets, enabled, focused, contentOffset, scrollRef, updatePosition]);

  const rowRef = React.useCallback((node: HTMLElement | null) => {
    if (!node) return;
    const key = node.dataset.virtualRow;
    if (!key) return;
    const old = nodes.current.get(key);
    if (old && old !== node) observer.current?.unobserve(old);
    nodes.current.set(key, node);
    observer.current?.observe(node);
  }, []);
  React.useLayoutEffect(() => {
    for (const [key, node] of nodes.current)
      if (!node.isConnected) {
        observer.current?.unobserve(node);
        nodes.current.delete(key);
      }
    const target = pendingFocus.current;
    if (!target) return;
    const node = nodes.current.get(target.key);
    if (!node?.isConnected) return;
    const controls = Array.from(node.querySelectorAll<HTMLElement>(focusable));
    if (node.matches(focusable)) controls.unshift(node);
    const control = target.last ? controls[controls.length - 1] : controls[0];
    if (control) {
      control.focus({ preventScroll: true });
      pendingFocus.current = null;
    }
  });
  const focusIndex = (index: number, last = false) => {
    const key = keys[index],
      viewport = scrollRef.current;
    if (!key || !viewport) return;
    pendingFocus.current = { key, last };
    setFocused(key);
    const top = offsets[index] + contentOffset(),
      bottom = offsets[index + 1] + contentOffset();
    if (top < viewport.scrollTop || bottom > viewport.scrollTop + viewport.clientHeight) viewport.scrollTop = top;
    updatePosition();
    refresh();
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (!enabled) return;
    const target = event.target as HTMLElement,
      row = target.closest<HTMLElement>('[data-virtual-row]');
    const index = row ? keys.indexOf(row.dataset.virtualRow!) : -1;
    if (event.ctrlKey && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault();
      focusIndex(event.key === 'Home' ? 0 : keys.length - 1);
      return;
    }
    if (event.key !== 'Tab' || !row || index < 0) return;
    const controls = Array.from(row.querySelectorAll<HTMLElement>(focusable));
    if (row.matches(focusable)) controls.unshift(row);
    const boundary = event.shiftKey ? controls[0] : controls[controls.length - 1];
    const next = index + (event.shiftKey ? -1 : 1);
    if (target === boundary && next >= 0 && next < keys.length) {
      event.preventDefault();
      focusIndex(next, event.shiftKey);
    }
  };
  const start = enabled ? Math.max(0, rowAt(offsets, position.top) - 8) : 0;
  const end = enabled ? Math.min(keys.length, rowAt(offsets, position.top + position.height) + 10) : keys.length;
  const indices = new Set<number>();
  for (let i = start; i < end; i++) indices.add(i);
  if (enabled)
    for (const key of [...pinned, ...(focused ? [focused] : [])]) {
      const index = keys.indexOf(key);
      if (index >= 0) indices.add(index);
    }
  let previous = 0;
  const rows = Array.from(indices)
    .sort((a, b) => a - b)
    .map(index => {
      const before = offsets[index] - previous;
      previous = offsets[index + 1];
      return { index, before };
    });
  return {
    enabled,
    rows,
    tail: offsets[keys.length] - previous,
    contentRef,
    rowRef,
    onKeyDown,
    focusIndex,
    onFocusCapture: (event: React.FocusEvent) => {
      const row = (event.target as HTMLElement).closest<HTMLElement>('[data-virtual-row]');
      if (row) setFocused(row.dataset.virtualRow ?? null);
    },
  };
}
