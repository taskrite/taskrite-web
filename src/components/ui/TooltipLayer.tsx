import React from 'react';
import { createPortal } from 'react-dom';
import './TooltipLayer.css';

/**
 * One app-wide tooltip for every element with a `title` (or `data-tooltip`) attribute.
 *
 * Native `title` tooltips never appear for keyboard or touch users, show after a long delay and cannot be
 * styled. Instead of rewriting each call site, this layer listens for hover and keyboard focus, moves the
 * element's `title` into `data-tooltip` (so the native bubble does not also appear) and renders an accessible
 * `role="tooltip"` bubble linked with `aria-describedby`.
 *
 * Opt out per element with `data-tooltip-native`. Choose a side with `data-tooltip-placement="bottom|right|top"`.
 */

const SHOW_DELAY_MS = 350;
const GAP = 8;
const TOOLTIP_ID = 'tr-tooltip';
const EXCLUDED = 'iframe, svg, svg *, [data-tooltip-native], [contenteditable="true"]';

type Placement = 'top' | 'bottom' | 'right';
type Active = { element: HTMLElement; text: string; placement: Placement };

/** `:focus-visible` is unsupported in some test DOMs; treat focus as keyboard focus there. */
function isFocusVisible(element: Element): boolean {
  try {
    return element.matches(':focus-visible');
  } catch {
    return true;
  }
}

function findTarget(node: EventTarget | null): HTMLElement | null {
  if (!(node instanceof Element)) return null;
  const element = node.closest<HTMLElement>('[title], [data-tooltip]');
  if (!element || element.matches(EXCLUDED)) return null;
  return element;
}

/** Moves `title` into `data-tooltip` once, keeping the accessible name it may have provided. */
function claim(element: HTMLElement): string {
  const title = element.getAttribute('title');
  if (title !== null) {
    element.removeAttribute('title');
    if (title.trim()) element.dataset.tooltip = title;
    const named =
      element.getAttribute('aria-label') || element.getAttribute('aria-labelledby') || element.textContent?.trim();
    if (!named && title.trim()) element.setAttribute('aria-label', title);
  }
  return element.dataset.tooltip?.trim() ?? '';
}

function position(anchor: DOMRect, bubble: DOMRect, preferred: Placement) {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  let placement = preferred;
  if (placement === 'top' && anchor.top - bubble.height - GAP < 0) placement = 'bottom';
  if (placement === 'bottom' && anchor.bottom + bubble.height + GAP > viewportHeight) placement = 'top';
  if (placement === 'right' && anchor.right + bubble.width + GAP > viewportWidth) placement = 'top';

  let top: number;
  let left: number;
  if (placement === 'right') {
    top = anchor.top + anchor.height / 2 - bubble.height / 2;
    left = anchor.right + GAP;
  } else {
    top = placement === 'top' ? anchor.top - bubble.height - GAP : anchor.bottom + GAP;
    left = anchor.left + anchor.width / 2 - bubble.width / 2;
  }
  left = Math.min(Math.max(GAP, left), viewportWidth - bubble.width - GAP);
  top = Math.min(Math.max(GAP, top), viewportHeight - bubble.height - GAP);
  return { top, left, placement };
}

export function TooltipLayer() {
  const [active, setActive] = React.useState<Active | null>(null);
  const [coords, setCoords] = React.useState<{ top: number; left: number; placement: Placement } | null>(null);
  const bubbleRef = React.useRef<HTMLDivElement>(null);
  const timer = React.useRef<number | undefined>(undefined);
  const activeRef = React.useRef<Active | null>(null);
  activeRef.current = active;

  React.useEffect(() => {
    const clearTimer = () => window.clearTimeout(timer.current);
    const hide = () => {
      clearTimer();
      setActive(null);
      setCoords(null);
    };
    const show = (element: HTMLElement, immediate: boolean) => {
      const text = claim(element);
      clearTimer();
      if (!text) return;
      const placement = (element.dataset.tooltipPlacement as Placement) || 'top';
      const open = () => {
        if (element.isConnected) setActive({ element, text, placement });
      };
      if (immediate) open();
      else timer.current = window.setTimeout(open, SHOW_DELAY_MS);
    };

    // Touch taps also emit compatibility mouse events; ignore hovers that follow a touch.
    let lastTouch = 0;
    const onTouchStart = () => {
      lastTouch = Date.now();
    };
    const onMouseOver = (event: MouseEvent) => {
      if (Date.now() - lastTouch < 800) return;
      const element = findTarget(event.target);
      if (!element) return;
      if (activeRef.current?.element === element) return;
      show(element, false);
    };
    const onMouseOut = (event: MouseEvent) => {
      const element = findTarget(event.target);
      if (!element) return;
      if (event.relatedTarget instanceof Node && element.contains(event.relatedTarget)) return;
      if (document.activeElement === element && isFocusVisible(element)) return;
      hide();
    };
    const onFocusIn = (event: FocusEvent) => {
      const element = findTarget(event.target);
      if (!element || element !== event.target) return;
      // Keyboard focus only; a mouse click focuses too but the hover path already handles it.
      if (!isFocusVisible(element)) return;
      show(element, true);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && activeRef.current) hide();
    };

    document.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
    document.addEventListener('mouseover', onMouseOver, true);
    document.addEventListener('mouseout', onMouseOut, true);
    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('focusout', hide, true);
    document.addEventListener('pointerdown', hide, true);
    document.addEventListener('click', hide, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      clearTimer();
      document.removeEventListener('touchstart', onTouchStart, true);
      document.removeEventListener('mouseover', onMouseOver, true);
      document.removeEventListener('mouseout', onMouseOut, true);
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('focusout', hide, true);
      document.removeEventListener('pointerdown', hide, true);
      document.removeEventListener('click', hide, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, []);

  // Link the bubble to its element while visible, unless it would only repeat the accessible name.
  React.useEffect(() => {
    if (!active) return;
    const { element, text } = active;
    if (element.getAttribute('aria-label') === text) return;
    const previous = element.getAttribute('aria-describedby');
    element.setAttribute('aria-describedby', previous ? `${previous} ${TOOLTIP_ID}` : TOOLTIP_ID);
    return () => {
      if (previous) element.setAttribute('aria-describedby', previous);
      else element.removeAttribute('aria-describedby');
    };
  }, [active]);

  React.useLayoutEffect(() => {
    if (!active || !bubbleRef.current) return;
    setCoords(
      position(active.element.getBoundingClientRect(), bubbleRef.current.getBoundingClientRect(), active.placement),
    );
  }, [active]);

  if (!active) return null;
  return createPortal(
    <div
      ref={bubbleRef}
      id={TOOLTIP_ID}
      role="tooltip"
      className="tr-tooltip"
      data-placement={coords?.placement ?? active.placement}
      style={coords ? { top: coords.top, left: coords.left } : { top: -9999, left: -9999 }}
    >
      {active.text}
    </div>,
    document.body,
  );
}

export default TooltipLayer;
