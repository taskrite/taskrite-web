import React from 'react';

/**
 * On small screens the pipeline list and the detail replace each other. Focus follows: to the detail heading
 * when it opens and back to the pressed list entry when it closes.
 */
export function usePipelineMobileDetail(pipelineId: number | undefined, configId: number, page: number) {
  const [isOpen, setIsOpen] = React.useState(false);
  const headingRef = React.useRef<HTMLHeadingElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);

  // Another repository or page means another list, so the detail no longer belongs to it.
  React.useLayoutEffect(() => {
    setIsOpen(false);
  }, [configId, page]);

  React.useEffect(() => {
    if (isOpen) headingRef.current?.focus();
  }, [isOpen, pipelineId]);

  const open = (trigger: HTMLButtonElement) => {
    triggerRef.current = trigger;
    setIsOpen(true);
  };
  const close = () => {
    setIsOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  return { isOpen, headingRef, open, close };
}

export type PipelineMobileDetail = ReturnType<typeof usePipelineMobileDetail>;
