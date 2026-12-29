import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import { translate, translateFor } from '@/i18n';
import React from 'react';
import UserAvatar from '@/components/ui/UserAvatar';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { useTheme } from '@/context/ThemeContext';
import type { Task } from '../../types';
import './TaskCommentsPanel.css';

type TaskComment = Task['comments'][number];

type TaskCommentsPanelProps = {
  taskId: number;
  comments: TaskComment[];
  commentText: string;
  commentComposerName: string;
  commentComposerAvatarUrl?: string | null;
  currentUserId?: number | null;
  /** Authors always delete their own comments; deleting the comments of others needs the delete permission. */
  canDeleteOthersComments: boolean;
  locale: string;
  theme: string | boolean;
  t: (key: string) => string;
  formatDateSafe: (dateString: string) => string;
  getAvatarInitials: (name?: string | null, fallback?: string) => string;
  getAvatarColorClass: (name: string | undefined | null, palette: string[]) => string;
  onCommentTextChange: (text: string) => void;
  onAddComment: () => void | Promise<void>;
  onDeleteComment: (taskId: number, commentId: number) => void;
};

const isDarkTheme = (theme: string | boolean) => theme === 'dark' || theme === true;

const TaskCommentsPanel: React.FC<TaskCommentsPanelProps> = ({
  taskId,
  comments,
  commentText,
  commentComposerName,
  commentComposerAvatarUrl,
  currentUserId,
  canDeleteOthersComments,
  locale,
  theme,
  t,
  formatDateSafe,
  getAvatarInitials,
  getAvatarColorClass,
  onCommentTextChange,
  onAddComment,
  onDeleteComment,
}) => {
  const isDark = isDarkTheme(theme);
  const commentsListRef = React.useRef<HTMLDivElement | null>(null);
  const orderedComments = React.useMemo(() => {
    return [...comments].sort((first, second) => {
      const firstSortAt = Number(('clientSortAt' in first ? first.clientSortAt : undefined) ?? 0);
      const secondSortAt = Number(('clientSortAt' in second ? second.clientSortAt : undefined) ?? 0);
      if (!Number.isNaN(firstSortAt) && !Number.isNaN(secondSortAt) && firstSortAt !== secondSortAt) {
        return secondSortAt - firstSortAt;
      }
      const firstTime = parseBusinessTimestamp(first.createdAt || 0).getTime();
      const secondTime = parseBusinessTimestamp(second.createdAt || 0).getTime();
      if (!Number.isNaN(firstTime) && !Number.isNaN(secondTime) && firstTime !== secondTime) {
        return secondTime - firstTime;
      }
      const firstId = Number(first.id || 0);
      const secondId = Number(second.id || 0);
      if (!Number.isNaN(firstId) && !Number.isNaN(secondId)) return secondId - firstId;
      return 0;
    });
  }, [comments]);
  const latestCommentKey = `${orderedComments[0]?.id ?? ''}-${orderedComments[0]?.createdAt ?? ''}`;

  React.useEffect(() => {
    if (!commentsListRef.current) return;
    commentsListRef.current.scrollTop = 0;
  }, [latestCommentKey]);

  return (
    <div className="task-comments-feed flex min-h-0 flex-col">
      <div className={`mb-3 flex items-center gap-2 border-b pb-2.5 border-slate-200/90 dark:border-slate-700/60`}>
        <div className={`rounded-md p-1.5 bg-indigo-50 dark:bg-indigo-500/15`}>
          <svg
            className="h-3.5 w-3.5 text-indigo-500"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
            />
          </svg>
        </div>
        <h3 className={`text-sm font-semibold text-tr-text-secondary`}>{t('taskManagement.commentsTab')}</h3>
        {comments.length > 0 && (
          <span
            className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1.5 text-[11px] font-bold bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400`}
          >
            {comments.length}
          </span>
        )}
      </div>

      <div ref={commentsListRef} className="mb-3 pr-1">
        {orderedComments.length === 0 ? (
          <EmptyCommentsState t={t} />
        ) : (
          <div className={`divide-y divide-slate-200/80 dark:divide-slate-800/80`}>
            {orderedComments.map((comment, index) => (
              <CommentItem
                key={comment.id ? `comment-${comment.id}` : `comment-${index}-${comment.author}`}
                taskId={taskId}
                comment={comment}
                isLast={index === orderedComments.length - 1}
                isCurrentUserComment={comment.authorType === 'USER' && comment.authorUserId === currentUserId}
                canDeleteOthersComments={canDeleteOthersComments}
                locale={locale}
                isDark={isDark}
                formatDateSafe={formatDateSafe}
                onDeleteComment={onDeleteComment}
              />
            ))}
          </div>
        )}
      </div>

      <CommentComposer
        commentText={commentText}
        commentComposerName={commentComposerName}
        commentComposerAvatarUrl={commentComposerAvatarUrl}
        locale={locale}
        isDark={isDark}
        t={t}
        getAvatarInitials={getAvatarInitials}
        getAvatarColorClass={getAvatarColorClass}
        onCommentTextChange={onCommentTextChange}
        onAddComment={onAddComment}
      />
    </div>
  );
};

type EmptyCommentsStateProps = {
  t: (key: string) => string;
};

const EmptyCommentsState: React.FC<EmptyCommentsStateProps> = ({ t }) => (
  <div
    className={`rounded-md border px-4 py-5 text-sm border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-900/25 dark:text-slate-500`}
  >
    <div className={`mb-2 flex h-8 w-8 items-center justify-center rounded-md bg-tr-surface-hover`}>
      <svg
        className={`h-5 w-5 text-tr-text-tertiary`}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
        />
      </svg>
    </div>
    <p className={`font-semibold text-tr-text-secondary`}>{t('taskManagement.noCommentsYet')}</p>
    <p className={`mt-1 text-xs text-slate-500`}>{t('taskManagement.addFirstComment')}</p>
  </div>
);

type CommentItemProps = {
  taskId: number;
  comment: TaskComment;
  isLast: boolean;
  isCurrentUserComment: boolean;
  canDeleteOthersComments: boolean;
  locale: string;
  isDark: boolean;
  formatDateSafe: (dateString: string) => string;
  onDeleteComment: (taskId: number, commentId: number) => void;
};

/** Same confirmation as other deletes; mounted only while open so it reads the theme from context. */
function CommentDeleteDialog(props: Omit<React.ComponentProps<typeof ConfirmationDialog>, 'open' | 'theme'>) {
  const { theme } = useTheme();
  return <ConfirmationDialog open theme={theme} {...props} />;
}

export const CommentItem: React.FC<CommentItemProps> = ({
  taskId,
  comment,
  isLast,
  isCurrentUserComment,
  canDeleteOthersComments,
  locale,
  isDark,
  onDeleteComment,
}) => {
  const [confirmingDelete, setConfirmingDelete] = React.useState(false);
  return (
    <div className="group relative flex gap-3 py-3 first:pt-0 last:pb-0">
      {!isLast && (
        <div
          className={`absolute bottom-0 left-[15px] top-9 w-px ${'bg-[linear-gradient(180deg,rgba(165,180,252,0.75),rgba(226,232,240,0.92))] dark:bg-[linear-gradient(180deg,rgba(99,102,241,0.24),rgba(51,65,85,0.78))]'}`}
        />
      )}
      <UserAvatar
        displayName={comment.author}
        profileImageUrl={comment.avatarUrl ?? comment.profileImageUrl}
        size="sm"
        isDark={isDark}
        className={`z-10 mt-0.5 ring-2 ring-white dark:ring-slate-950`}
      />
      <div className="task-comment-body min-w-0 flex-1">
        <div className="task-comment-heading">
          <div className="task-comment-author">
            <span className={`task-comment-name text-[13px] font-semibold text-tr-text-primary`}>{comment.author}</span>
            {isCurrentUserComment && (
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.12em] ring-1 bg-indigo-100 text-indigo-700 ring-indigo-200 dark:bg-indigo-400/16 dark:text-indigo-200 dark:ring-indigo-400/20`}
              >
                {translate(locale, 'ui.taskCommentsPanel.you')}
              </span>
            )}
          </div>
          <CommentTimestamp value={comment.createdAt} locale={locale} />
          {(isCurrentUserComment || canDeleteOthersComments) && (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              title={translate(locale, 'ui.taskCommentsPanel.deleteComment')}
              aria-label={translate(locale, 'ui.taskCommentsPanel.deleteComment')}
              className={`task-comment-delete rounded-md p-1 opacity-60 transition-all group-hover:opacity-100 focus-visible:opacity-100 text-slate-500 hover:bg-red-50 hover:text-red-500 dark:text-slate-400 dark:hover:bg-red-900/30 dark:hover:text-red-400`}
            >
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </button>
          )}
        </div>
        <div className="px-3 pb-3">
          <p className={`whitespace-pre-wrap text-[13px] leading-5 text-tr-text-secondary`}>{comment.text}</p>
        </div>
      </div>
      {confirmingDelete && (
        <CommentDeleteDialog
          title={translateFor(locale.startsWith('tr'), 'ui.taskCommentsPanel.deleteComment')}
          description={translate(locale, 'ui.taskCommentsPanel.deleteCommentDescription')}
          objectName={comment.text?.slice(0, 80)}
          onCancel={() => setConfirmingDelete(false)}
          onConfirm={async () => {
            setConfirmingDelete(false);
            await onDeleteComment(taskId, comment.id);
          }}
        />
      )}
    </div>
  );
};

type CommentComposerProps = {
  commentText: string;
  commentComposerName: string;
  commentComposerAvatarUrl?: string | null;
  locale: string;
  isDark: boolean;
  t: (key: string) => string;
  getAvatarInitials: (name?: string | null, fallback?: string) => string;
  getAvatarColorClass: (name: string | undefined | null, palette: string[]) => string;
  onCommentTextChange: (text: string) => void;
  onAddComment: () => void | Promise<void>;
};

export function CommentTimestamp({ value, locale }: { value: string; locale: string }) {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  // A bare date is that day at local midnight, so it never moves to another day.
  const date = dateOnly ? new Date(`${value}T00:00:00`) : parseBusinessTimestamp(value);
  const valid = Boolean(value) && Number.isFinite(date.getTime());
  const language = locale.startsWith('tr') ? 'tr-TR' : 'en-US';
  const label = valid
    ? new Intl.DateTimeFormat(language, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(date) +
      (dateOnly
        ? ''
        : ` · ${new Intl.DateTimeFormat(language, { hour: '2-digit', minute: '2-digit', hour12: false }).format(date)}`)
    : '—';
  return (
    <time
      className={`task-comment-date text-tr-text-tertiary`}
      dateTime={valid ? value : undefined}
      title={
        valid
          ? date.toLocaleString(language, {
              ...(dateOnly ? { dateStyle: 'full' } : { dateStyle: 'full', timeStyle: 'medium' }),
            })
          : undefined
      }
    >
      {label}
    </time>
  );
}

export const CommentComposer: React.FC<CommentComposerProps> = ({
  commentText,
  commentComposerName,
  commentComposerAvatarUrl,
  locale,
  isDark,
  t,
  onCommentTextChange,
  onAddComment,
}) => {
  const [sending, setSending] = React.useState(false);
  const send = async () => {
    if (sending || !commentText.trim()) return;
    setSending(true);
    try {
      await onAddComment();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="task-comment-composer flex items-start gap-3">
      <UserAvatar
        displayName={commentComposerName}
        profileImageUrl={commentComposerAvatarUrl}
        size="sm"
        isDark={isDark}
        className="mt-1"
      />
      <div
        className={`task-comment-editor min-w-0 flex-1 rounded-lg border transition-colors ${'border-slate-200 bg-white dark:border-slate-700/70 dark:bg-slate-900/35'}`}
      >
        <div className="task-composer-identity">{commentComposerName}</div>
        <textarea
          value={commentText}
          aria-label={t('taskManagement.addCommentPlaceholder')}
          disabled={sending}
          onChange={event => onCommentTextChange(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey) && commentText.trim()) {
              event.preventDefault();
              void send();
            }
          }}
          placeholder={t('taskManagement.addCommentPlaceholder')}
          className={`task-comment-input min-h-[80px] w-full resize-y border-0 px-3 py-2 text-[13px] leading-5 outline-none bg-transparent text-tr-text-primary placeholder-slate-400`}
          rows={2}
        />
        <div
          className={`task-comment-editor-footer flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2 border-tr-border`}
        >
          <span className={`flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-600`}>
            <kbd
              className={`rounded border px-1 py-0.5 font-mono text-[11px] border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-500`}
            >
              Ctrl
            </kbd>
            <span>+</span>
            <kbd
              className={`rounded border px-1 py-0.5 font-mono text-[11px] border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-500`}
            >
              ↵
            </kbd>
            <span className="ml-0.5">{t('taskManagement.sendHint')}</span>
          </span>
          <div className="flex items-center gap-2">
            {commentText.trim() && (
              <button
                onClick={() => onCommentTextChange('')}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-700/60 dark:hover:text-slate-200`}
              >
                {t('taskManagement.clearText')}
              </button>
            )}
            <button
              onClick={send}
              disabled={sending || !commentText.trim()}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-all ${
                commentText.trim()
                  ? 'bg-blue-600 text-white shadow-sm shadow-indigo-500/20 hover:bg-blue-500'
                  : 'cursor-not-allowed text-slate-500 ring-1 bg-slate-200/90 ring-slate-300/80 dark:bg-slate-700/90 dark:ring-slate-600/70'
              }`}
            >
              <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
              {sending
                ? translateFor(locale.startsWith('tr'), 'ui.taskCommentsPanel.sending')
                : t('taskManagement.addCommentBtn')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TaskCommentsPanel;
