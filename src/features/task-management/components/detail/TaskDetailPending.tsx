import { translate } from '@/i18n';
import { useRef } from 'react';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import './TaskDetailWorkspace.css';

type TaskDetailPendingProps = {
  task: { id: number; title: string };
  theme: 'light' | 'dark';
  locale: string;
  variant?: 'modal' | 'page';
  error?: string | null;
  onRetry?: () => void;
  onClose: () => void;
};

export default function TaskDetailPending({
  task,
  theme,
  locale,
  variant,
  error,
  onRetry,
  onClose,
}: TaskDetailPendingProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const isModal = variant !== 'page';
  const _tr = locale.startsWith('tr');
  const taskLabel = `${translate(locale, 'ui.taskDetailPending.task')} #${task.id}`;
  const closeLabel = translate(locale, 'ui.taskDetailPending.close');
  useDialogFocus(isModal, dialogRef, onClose);

  return (
    <div className={`task-workspace-root task-theme-${theme} task-workspace-overlay`}>
      <div
        ref={dialogRef}
        tabIndex={isModal ? -1 : undefined}
        role={isModal ? 'dialog' : undefined}
        aria-modal={isModal || undefined}
        aria-label={isModal ? taskLabel : undefined}
        className="task-workspace task-detail-pending"
      >
        <header className="task-detail-header">
          <div className="task-detail-toolbar">
            <span className="task-identifier">{taskLabel}</span>
            <button
              type="button"
              className="task-quiet-button task-detail-pending-close"
              onClick={onClose}
              aria-label={closeLabel}
            >
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <h2 className="task-detail-pending-title">{task.title}</h2>
          <p className="task-detail-pending-status" role={error ? 'alert' : 'status'}>
            {!error && <span aria-hidden="true" className="task-detail-pending-spinner motion-safe:animate-spin" />}
            {error || translate(locale, 'ui.taskDetailPending.loadingTaskDetails')}
          </p>
          {error && onRetry && (
            <button type="button" className="task-primary-button mt-3" onClick={onRetry}>
              {translate(locale, 'ui.taskDetailPending.retry')}
            </button>
          )}
        </header>
        {!error && (
          <div aria-hidden="true">
            <div className="task-detail-tabs task-detail-pending-tabs">
              <span />
              <span />
              <span />
            </div>
            <div className="task-workspace-body">
              <div className="task-workspace-content task-detail-pending-lines">
                <span className="w-28" />
                <span className="w-11/12" />
                <span className="w-4/5" />
                <span className="w-3/5" />
              </div>
              <div className="task-properties-inspector task-detail-pending-lines">
                <span className="w-24" />
                <span className="w-4/5" />
                <span className="w-3/5" />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
