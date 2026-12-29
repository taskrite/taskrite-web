import React from 'react';
import { PriorityBars } from '@/components/ui/PriorityBars';
import { workflowStatusLabel } from '@/features/task-management/utils/taskDisplay';
import { translate } from '@/i18n';
import { loadTaskPreview, type TaskPreview } from '../../api/taskPreview';

// The card is loaded on hover or focus, so scrolling past many keys does not fire requests.
const HOVER_DELAY_MS = 300;
const CARD_MAX_WIDTH = 300;
const VIEW_MARGIN = 16;

function TaskPreviewCard({
  preview,
  label,
  locale,
}: {
  /** Null while it is loading. */
  preview: TaskPreview | null;
  label: string;
  locale: string;
}) {
  const text = (key: string) => translate(locale, `chatTaskPreview.${key}`);
  if (preview?.state !== 'ready')
    return <span className="chat-task-card-muted">{text(preview ? 'unavailable' : 'loading')}</span>;

  const { task, columnLabel } = preview;
  return (
    <>
      <span className="chat-task-card-key">{label}</span>
      <span className="chat-task-card-title">{task.title}</span>
      <span className="chat-task-card-meta">
        <span className="chat-task-card-status">{columnLabel || workflowStatusLabel(task.status, locale)}</span>
        <span className="chat-task-card-priority" data-priority={task.priority}>
          <PriorityBars priority={task.priority} size={12} />
          {translate(locale, `taskManagement.${task.priority}`)}
        </span>
        <span className="chat-task-card-assignee">{task.assignee || text('unassigned')}</span>
      </span>
    </>
  );
}

/** A task key mentioned in chat: a link that shows a small summary card after a short hover or on focus. */
export function ChatTaskKeyLink({
  id,
  label,
  href,
  locale,
  onNavigate,
}: {
  id: number;
  label: string;
  href: string;
  locale: string;
  onNavigate: (href: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [preview, setPreview] = React.useState<TaskPreview | null>(null);
  const [alignEnd, setAlignEnd] = React.useState(false);
  const timer = React.useRef<number | null>(null);
  const anchorRef = React.useRef<HTMLSpanElement | null>(null);
  const cardId = React.useId();

  const show = React.useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      // Open towards the side with room, so cards on right-aligned (own) messages stay inside the view.
      const rect = anchorRef.current?.getBoundingClientRect();
      setAlignEnd(Boolean(rect && rect.left + CARD_MAX_WIDTH > window.innerWidth - VIEW_MARGIN));
      setOpen(true);
      void loadTaskPreview(id).then(setPreview);
    }, HOVER_DELAY_MS);
  }, [id]);
  const hide = React.useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    setOpen(false);
  }, []);
  React.useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  return (
    <span ref={anchorRef} className="chat-task-key" onMouseEnter={show} onMouseLeave={hide}>
      <a
        href={href}
        className="chat-task-key-link"
        aria-describedby={open ? cardId : undefined}
        onFocus={show}
        onBlur={hide}
        onKeyDown={event => {
          if (event.key === 'Escape') hide();
        }}
        onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
          event.preventDefault();
          hide();
          onNavigate(href);
        }}
      >
        {label}
      </a>
      {open ? (
        <span id={cardId} role="tooltip" className="chat-task-card" data-align={alignEnd ? 'end' : 'start'}>
          <TaskPreviewCard preview={preview} label={label} locale={locale} />
        </span>
      ) : null}
    </span>
  );
}
