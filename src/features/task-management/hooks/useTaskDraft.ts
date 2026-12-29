import { useCallback, useState } from 'react';

/** Text typed for the open task; it is discarded when another task opens, not when the same task is updated. */
export function useTaskDraft(taskId: number | undefined) {
  const [draftTaskId, setDraftTaskId] = useState(taskId);
  const [draft, setDraft] = useState('');
  if (draftTaskId !== taskId) {
    setDraftTaskId(taskId);
    setDraft('');
  }
  /** Empties the field after a successful send, unless something else was typed meanwhile. */
  const clearSentDraft = useCallback((sent: string) => setDraft(current => (current === sent ? '' : current)), []);
  return [draft, setDraft, clearSentDraft] as const;
}
