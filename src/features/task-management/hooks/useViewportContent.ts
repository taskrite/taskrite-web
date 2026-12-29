import React from 'react';
import { observeColumn } from '../utils/board/viewportObserver';

/** Keep the scroll/drop surface mounted; defer only its offscreen contents. */
export function useViewportContent(enabled: boolean, initiallyVisible: boolean, pinned: boolean) {
  const supported = enabled && typeof IntersectionObserver === 'function';
  const ref = React.useRef<HTMLDivElement>(null);
  const [near, setNear] = React.useState(initiallyVisible);
  const [focused, setFocused] = React.useState(false);
  const extent = React.useRef(0);
  const scrollTop = React.useRef(0);
  const visible = !supported || near || pinned || focused;
  const latest = React.useRef({ near, visible });
  React.useLayoutEffect(() => {
    latest.current = { near, visible };
  }, [near, visible]);
  React.useEffect(() => {
    const node = ref.current;
    if (!supported || !node) return;
    let active = true;
    const unsubscribe = observeColumn(node, entry => {
      if (!active) return;
      if (!entry.isIntersecting && latest.current.visible) {
        extent.current = Math.max(node.scrollHeight, node.clientHeight);
        scrollTop.current = node.scrollTop;
      }
      if (latest.current.near !== entry.isIntersecting) {
        latest.current.near = entry.isIntersecting;
        setNear(entry.isIntersecting);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [supported]);
  React.useLayoutEffect(() => {
    if (visible && ref.current && scrollTop.current) ref.current.scrollTop = scrollTop.current;
  }, [visible]);
  return {
    ref,
    visible,
    supported,
    extent: extent.current,
    onFocusCapture: () => setFocused(true),
    onBlurCapture: (event: React.FocusEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
        extent.current = Math.max(event.currentTarget.scrollHeight, event.currentTarget.clientHeight);
        scrollTop.current = event.currentTarget.scrollTop;
        setFocused(false);
      }
    },
    onScroll: (event: React.UIEvent<HTMLDivElement>) => {
      scrollTop.current = event.currentTarget.scrollTop;
    },
  };
}
