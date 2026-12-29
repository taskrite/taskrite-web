import { useEffect, useState, type RefObject } from 'react';

/** Below this width the detail drawer stacks its panels. */
const COMPACT_DETAIL_WIDTH = 1280;
const SERVER_WIDTH = 1440;

const readWindowWidth = () => (typeof window !== 'undefined' ? window.innerWidth : SERVER_WIDTH);

/**
 * Measures the page and the board's scroll container. `boardMountKey` has to change whenever the container can
 * (dis)appear, so the new element is observed.
 */
export function useBoardViewport(scrollContainerRef: RefObject<HTMLElement | null>, boardMountKey: string) {
  const [viewportWidth, setViewportWidth] = useState(readWindowWidth);
  const [boardViewportWidth, setBoardViewportWidth] = useState(readWindowWidth);

  useEffect(() => {
    const measure = () => {
      setViewportWidth(window.innerWidth);
      setBoardViewportWidth(scrollContainerRef.current?.clientWidth || window.innerWidth);
    };
    measure();

    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => measure()) : null;
    if (scrollContainerRef.current) resizeObserver?.observe(scrollContainerRef.current);
    window.addEventListener('resize', measure);
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [scrollContainerRef, boardMountKey]);

  return { boardViewportWidth, isCompactDetailLayout: viewportWidth < COMPACT_DETAIL_WIDTH };
}

/** The one open card or column menu; a press anywhere outside closes it. */
export function useBoardMenus() {
  const [openTaskMenuId, setOpenTaskMenuId] = useState<number | null>(null);
  const [openColumnMenuId, setOpenColumnMenuId] = useState<number | null>(null);

  useEffect(() => {
    if (openTaskMenuId === null && openColumnMenuId === null) return;
    const closeMenus = () => {
      setOpenTaskMenuId(null);
      setOpenColumnMenuId(null);
    };
    document.addEventListener('pointerdown', closeMenus);
    return () => document.removeEventListener('pointerdown', closeMenus);
  }, [openColumnMenuId, openTaskMenuId]);

  return { openTaskMenuId, setOpenTaskMenuId, openColumnMenuId, setOpenColumnMenuId };
}

/** Lets the page around an embedded detail show through and keeps it from scrolling. */
export function useTransparentEmbedPage(isEmbedDetail: boolean) {
  useEffect(() => {
    if (!isEmbedDetail) return;
    const { body, documentElement: html } = document;
    const previous = {
      bodyBackground: body.style.background,
      htmlBackground: html.style.background,
      bodyOverflow: body.style.overflow,
    };
    body.style.background = 'transparent';
    html.style.background = 'transparent';
    body.style.overflow = 'hidden';
    return () => {
      body.style.background = previous.bodyBackground;
      html.style.background = previous.htmlBackground;
      body.style.overflow = previous.bodyOverflow;
    };
  }, [isEmbedDetail]);
}
