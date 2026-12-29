import { translate } from '@/i18n';
import React from 'react';
import TaskCommentsPanel, { CommentComposer, CommentItem } from '../comments/TaskCommentsPanel';
import TaskHistoryPanel, { HistoryTimelineItem } from './TaskHistoryPanel';
import type { TaskDetailDrawerProps } from '../detail/TaskDetailDrawer';
import { buildActivityStream } from '../../utils/activityStream';

export default function TaskActivityFeed(props: TaskDetailDrawerProps) {
  const [filter, setFilter] = React.useState<'all' | 'comments' | 'history'>('all');
  const {
    selectedTask,
    locale,
    theme,
    t,
    user,
    formatDateSafe,
    getAvatarInitials,
    getAvatarColorClass,
    commentText,
    commentComposerName,
    commentComposerAvatarUrl,
    onCommentTextChange,
    onAddComment,
    onDeleteComment,
    canDeleteOthersComments,
    taskHistory,
    groupedTaskHistory,
    loadingTaskHistory,
    historyEntriesTodayCount,
    latestHistoryEntry,
    topHistoryFieldEntry,
    historyFilter,
    historySearch,
    expandedHistoryGroups,
    formatHistoryFieldLabel,
    formatHistoryValue,
    onHistoryFilterChange,
    onHistorySearchChange,
    onToggleHistoryGroup,
  } = props;
  const isDark = theme === 'dark';
  const _tr = locale.startsWith('tr');
  // Comments retain their existing newest-first and client-sort semantics.
  // Personal notes remain in their own authorized editor; they are not public events.
  const events = React.useMemo(
    () => buildActivityStream(selectedTask.comments, taskHistory),
    [selectedTask.comments, taskHistory],
  );
  const counts = {
    all: selectedTask.comments.length + taskHistory.length,
    comments: selectedTask.comments.length,
    history: taskHistory.length,
  };
  const commentProps = {
    taskId: selectedTask.id,
    comments: selectedTask.comments,
    locale,
    theme,
    t,
    currentUserId: user?.userId,
    formatDateSafe,
    getAvatarInitials,
    getAvatarColorClass,
    commentText,
    commentComposerName,
    commentComposerAvatarUrl,
    onCommentTextChange,
    onAddComment,
    onDeleteComment,
    canDeleteOthersComments,
  };
  return (
    <section className="task-workspace-section">
      <div className="task-section-heading">
        <h2>{translate(locale, 'ui.taskActivityFeed.activity')}</h2>
        <div className="task-activity-filters" aria-label={translate(locale, 'ui.taskActivityFeed.activityFilter')}>
          {(['all', 'comments', 'history'] as const).map(value => (
            <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>
              {value === 'all'
                ? translate(locale, 'ui.taskActivityFeed.all')
                : value === 'comments'
                  ? translate(locale, 'ui.taskActivityFeed.comments')
                  : translate(locale, 'ui.taskActivityFeed.history')}
              {counts[value] > 0 && (
                <span className="task-tab-count" aria-hidden="true">
                  {counts[value]}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      {filter === 'comments' ? (
        <TaskCommentsPanel {...commentProps} />
      ) : filter === 'history' ? (
        <TaskHistoryPanel
          {...{
            taskHistory,
            groupedTaskHistory,
            loadingTaskHistory,
            historyEntriesTodayCount,
            latestHistoryEntry,
            topHistoryFieldEntry,
            historyFilter,
            historySearch,
            expandedHistoryGroups,
            locale,
            theme,
            formatDateSafe,
            formatHistoryFieldLabel,
            formatHistoryValue,
            onHistoryFilterChange,
            onHistorySearchChange,
            onToggleHistoryGroup,
          }}
        />
      ) : (
        <>
          <CommentComposer {...commentProps} isDark={isDark} />
          <div className="mt-5">
            {loadingTaskHistory && (
              <p role="status" className="task-muted">
                {translate(locale, 'ui.taskActivityFeed.loadingHistory')}
              </p>
            )}
            {events.length === 0 ? (
              <p className="task-muted py-4">{translate(locale, 'ui.taskActivityFeed.noActivityYetStart')}</p>
            ) : (
              events.map((event, index) =>
                event.kind === 'comment' ? (
                  <CommentItem
                    key={`comment-${event.comment.id}`}
                    taskId={selectedTask.id}
                    comment={event.comment}
                    isLast={index === events.length - 1}
                    isCurrentUserComment={
                      event.comment.authorType === 'USER' && event.comment.authorUserId === user?.userId
                    }
                    {...{ locale, isDark, formatDateSafe, onDeleteComment, canDeleteOthersComments }}
                  />
                ) : (
                  <HistoryTimelineItem
                    key={event.group.key}
                    group={event.group}
                    index={index}
                    totalGroups={events.length}
                    isExpanded={!!expandedHistoryGroups[event.group.key]}
                    onToggle={() => onToggleHistoryGroup(event.group.key)}
                    {...{ locale, formatDateSafe, formatHistoryFieldLabel, formatHistoryValue }}
                  />
                ),
              )
            )}
          </div>
        </>
      )}
    </section>
  );
}
