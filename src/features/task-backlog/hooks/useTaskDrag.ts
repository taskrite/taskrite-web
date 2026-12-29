import React from 'react';

/** One drag at a time: the dragged task, where it came from and what it currently hovers over. */
export function useTaskDrag() {
  const [taskId, setTaskId] = React.useState<number | null>(null);
  const [overSectionId, setOverSectionId] = React.useState<string | null>(null);
  const [overRowKey, setOverRowKey] = React.useState<string | null>(null);
  // Read during dragover, before React re-renders with the state set in dragstart.
  const sourceSectionRef = React.useRef<string | null>(null);

  const start = (draggedTaskId: number, sourceSectionId: string | null = null) => {
    setTaskId(draggedTaskId);
    sourceSectionRef.current = sourceSectionId;
  };
  const end = () => {
    setTaskId(null);
    setOverSectionId(null);
    setOverRowKey(null);
    sourceSectionRef.current = null;
  };
  const leaveSection = (sectionId: string) => setOverSectionId(current => (current === sectionId ? null : current));

  return {
    taskId,
    overSectionId,
    setOverSectionId,
    overRowKey,
    setOverRowKey,
    sourceSectionRef,
    start,
    end,
    leaveSection,
  };
}

export type TaskDrag = ReturnType<typeof useTaskDrag>;
