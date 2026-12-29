import React from 'react';

/** Whole pixel width of an element; 1 until it was measured. */
export function useElementWidth(ref: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = React.useState(1);
  React.useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const updateWidth = () => setWidth(Math.max(1, Math.floor(element.getBoundingClientRect().width)));
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}
