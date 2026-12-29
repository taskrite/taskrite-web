import { useCallback, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { chatShareTaskHref } from '@/features/group-chat/utils/composer/taskShareIntent';
import { translateFor } from '@/i18n';
import { buildTaskDetailHref } from './lib/taskDetailHref';
import type { TaskFeedback } from './useTaskFeedback';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

type TaskDetailNavigationOptions = {
  currentProductId: number | null;
  /** The detail lies over another page, which closes it itself. */
  embeddedMode: boolean;
  /** Only the detail is shown: embedded in a page or in an iframe. */
  isEmbedDetail: boolean;
  onEmbeddedClose: (() => void) | undefined;
  workspace: Pick<TaskWorkspaceState, 'selectedTask' | 'setShowTaskDetail' | 'openedDetailTaskIdRef'>;
  /** Clears what the detail kept for its task. */
  onClosed: () => void;
  feedback: TaskFeedback;
};

/** Leaves the open task in every way it can be shown, and links to it. */
export function useTaskDetailNavigation({
  currentProductId,
  embeddedMode,
  isEmbedDetail,
  onEmbeddedClose,
  workspace: { selectedTask, setShowTaskDetail, openedDetailTaskIdRef },
  onClosed,
  feedback: { addNotification, locale },
}: TaskDetailNavigationOptions) {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [focusMode, setFocusMode] = useState(false);

  const handleCloseTaskDetail = useCallback(() => {
    setShowTaskDetail(false);
    openedDetailTaskIdRef.current = null;
    onClosed();
    if (embeddedMode) {
      onEmbeddedClose?.();
      return;
    }
    if (isEmbedDetail && typeof window !== 'undefined' && window.parent && window.parent !== window) {
      window.parent.postMessage({ type: 'crm-task-detail-close' }, window.location.origin);
    }
    const params = new URLSearchParams(search);
    if (!params.has('taskId')) return;
    params.delete('taskId');
    params.delete('embedDetail');
    const nextSearch = params.toString();
    navigate({ pathname, search: nextSearch ? `?${nextSearch}` : '' }, { replace: true });
  }, [
    embeddedMode,
    isEmbedDetail,
    navigate,
    onClosed,
    onEmbeddedClose,
    openedDetailTaskIdRef,
    pathname,
    search,
    setShowTaskDetail,
  ]);

  const fullPageHref = selectedTask
    ? buildTaskDetailHref(selectedTask.id, currentProductId, { pathname, search })
    : undefined;

  const handleCopyTaskLink = useCallback(() => {
    if (!fullPageHref || typeof window === 'undefined') return;
    void navigator.clipboard?.writeText(new URL(fullPageHref, window.location.origin).toString());
    addNotification(translateFor(locale.startsWith('tr'), 'ui.taskManagement.taskLinkCopied'), 'success');
  }, [addNotification, fullPageHref, locale]);

  return {
    fullPageHref,
    focusMode,
    handleToggleFocusMode: () => setFocusMode(current => !current),
    handleCloseTaskDetail,
    handleCopyTaskLink,
    handleShareTaskInChat: selectedTask ? () => navigate(chatShareTaskHref(selectedTask.id)) : undefined,
  };
}
