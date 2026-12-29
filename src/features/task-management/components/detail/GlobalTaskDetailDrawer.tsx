import { taskHref } from '../../utils/taskKey';
import { taskAssigneeLabel } from '../../utils/taskAssignee';
import { taskStatusLabel } from '../../utils/board/columnLabels';
import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import API_URLS from '@/config/apiConfig';
import { useAuth } from '@/context/AuthContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { authFetch } from '@/lib/api/apiClient';
import { ApiError, ensureApiSuccess, getApiErrorMessage } from '@/lib/api/apiErrors';
import { useAsyncScope } from '@/hooks/useAsyncScope';
import { getSessionScopeVersion, SESSION_SCOPE_RESET_EVENT } from '@/lib/auth/sessionScope';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { getTaskDetail } from '@/features/task-management';
import type { TaskComment, TaskItem } from '../../api/taskData';
import GlobalObjectDrawerShell from '@/components/ui/GlobalObjectDrawerShell';
import { useI18n } from '@/context/LanguageContext';
import UserAvatar from '@/components/ui/UserAvatar';
import {
  DeliveryDrawerSignals,
  type DeliveryDrawerContext,
} from '@/features/delivery-control/components/DeliveryDrawerSignals';
import { deliveryDate, deliveryDueDate } from '@/features/delivery-control/utils/riskModel';
import DeliveryFollowups from '@/features/delivery-control/components/DeliveryFollowups';
import { taskKey } from '../../utils/taskKey';

function parseTaskIdParam(value: string | null): number | null {
  if (!value) return null;
  const match = value.match(/\d+/);
  if (!match) return null;
  const taskId = Number(match[0]);
  return Number.isFinite(taskId) && taskId > 0 ? taskId : null;
}

function normalizeTagList(tags: TaskItem['tags']) {
  if (Array.isArray(tags)) return tags;
  if (!tags) return [];
  if (typeof tags === 'string') {
    try {
      const parsed = JSON.parse(tags);
      return Array.isArray(parsed)
        ? parsed
        : tags
            .split(',')
            .map(tag => tag.trim())
            .filter(Boolean);
    } catch {
      return tags
        .split(',')
        .map(tag => tag.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function priorityTone(priority?: string) {
  switch (String(priority || '').toLowerCase()) {
    case 'critical':
    case 'high':
      return 'border-red-200 bg-red-50 text-red-700 dark:border-red-500/25 dark:bg-red-950/35 dark:text-red-300';
    case 'medium':
      return 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/25 dark:bg-amber-950/35 dark:text-amber-300';
    default:
      return 'border-tr-border bg-tr-surface-muted text-tr-text-secondary';
  }
}

export default function GlobalTaskDetailDrawer() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currentProductId, validationRevision } = useProduct();
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const copy = React.useCallback((key: string) => t(`deliveryWorkspace.${key}`), [t]);
  const accessDenied = copy('taskAccessDenied');
  const loadFailure = t('ui.taskManagement.taskDetailCouldNot');
  const commentInput = React.useRef<HTMLTextAreaElement>(null);
  const fromDelivery = location.pathname === '/crm/delivery-control';
  const { isRestrictedSupportUser, isLoading: workspaceLoading, productRoleName } = useWorkspaceExperience();
  const workspace = getWorkspaceStyles(theme);
  const isDark = theme === 'dark';

  const taskId = React.useMemo(() => {
    if (location.pathname === '/crm/task-management') return null;
    return parseTaskIdParam(new URLSearchParams(location.search).get('taskId'));
  }, [location.pathname, location.search]);

  const [sessionScope, setSessionScope] = React.useState(getSessionScopeVersion);
  const selectionKey = `${taskId}:${user?.userId ?? ''}:${sessionScope}:${currentProductId}:${validationRevision}:${productRoleName}:${isRestrictedSupportUser}:${workspaceLoading}`;
  const scope = useAsyncScope(selectionKey);
  const loadGeneration = React.useRef(0);
  const [taskRecord, setTaskRecord] = React.useState<{ key: string; value: TaskItem } | null>(null);
  const task =
    !isRestrictedSupportUser && !workspaceLoading && taskRecord?.key === selectionKey ? taskRecord.value : null;
  const statusLabel = task ? taskStatusLabel(task, locale) : '';
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [commentText, setCommentText] = React.useState('');
  const [submittingComment, setSubmittingComment] = React.useState(false);
  const [actionMessage, setActionMessage] = React.useState<string | null>(null);

  React.useEffect(() => {
    const reset = () => setSessionScope(getSessionScopeVersion());
    window.addEventListener(SESSION_SCOPE_RESET_EVENT, reset);
    return () => window.removeEventListener(SESSION_SCOPE_RESET_EVENT, reset);
  }, []);

  const closeDrawer = React.useCallback(() => {
    const params = new URLSearchParams(location.search);
    params.delete('taskId');
    params.delete('taskDrawer');
    params.delete('deliveryAction');
    const nextSearch = params.toString();
    navigate({ pathname: location.pathname, search: nextSearch ? `?${nextSearch}` : '' }, { replace: true });
  }, [location.pathname, location.search, navigate]);

  const loadTask = React.useCallback(
    async (options?: { silent?: boolean }) => {
      const generation = ++loadGeneration.current;
      const ownsScope = scope.capture();
      const current = () => ownsScope() && generation === loadGeneration.current;
      if (!taskId || !user?.userId || workspaceLoading || isRestrictedSupportUser) {
        setTaskRecord(null);
        setError(isRestrictedSupportUser ? accessDenied : null);
        setLoading(workspaceLoading);
        return;
      }

      if (!options?.silent) setLoading(true);
      setError(null);
      try {
        const normalized = await getTaskDetail(taskId);
        if (!current()) return;
        if (normalized.id !== taskId) throw new ApiError(404);
        setTaskRecord({ key: selectionKey, value: normalized });
      } catch (err) {
        if (!current()) return;
        setTaskRecord(null);
        setError(getApiErrorMessage(err, { locale, fallbackMessage: loadFailure }));
      } finally {
        if (current() && !options?.silent) setLoading(false);
      }
    },
    [
      scope,
      selectionKey,
      taskId,
      user?.userId,
      workspaceLoading,
      isRestrictedSupportUser,
      locale,
      accessDenied,
      loadFailure,
    ],
  );

  React.useEffect(() => {
    setCommentText('');
  }, [taskId, user?.userId, currentProductId, sessionScope]);
  React.useLayoutEffect(() => {
    setActionMessage(null);
    setSubmittingComment(false);
  }, [scope.key]);
  React.useEffect(() => {
    void loadTask();
  }, [loadTask]);
  React.useEffect(() => {
    if (task && !loading && new URLSearchParams(location.search).get('deliveryAction') === 'comment') {
      commentInput.current?.focus();
      commentInput.current?.scrollIntoView?.({ block: 'center' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- focus once per task, not on every task field update
  }, [task?.id, loading, location.search]);

  const openFullTaskPage = React.useCallback(() => {
    if (!taskId || !task) return;
    const productId = task?.productId ?? currentProductId;
    navigate(productId ? taskHref(taskId, productId) : `/crm/task-management?taskId=${taskId}`);
  }, [currentProductId, navigate, taskId, task]);

  const submitComment = React.useCallback(async () => {
    const text = commentText.trim();
    if (!text || !taskId || !task || submittingComment) return;
    const current = scope.capture();

    setSubmittingComment(true);
    setActionMessage(null);
    try {
      const response = await authFetch(API_URLS.taskComments(taskId), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          author: user?.name || user?.username || 'User',
          text,
        }),
      });
      await ensureApiSuccess(response);
      const result = await response.json().catch(() => ({}));
      if (!current()) return;

      const optimisticComment: TaskComment = {
        id: Number(result?.id ?? result?.Id ?? Date.now()),
        author: user?.name || user?.username || 'User',
        authorId: null,
        authorType: 'USER',
        authorUserId: Number(user?.userId ?? 0) || null,
        avatarUrl: null,
        profileImageUrl: null,
        text,
        createdAt: new Date().toISOString(),
      };
      setTaskRecord(record =>
        record?.key === selectionKey
          ? { ...record, value: { ...record.value, comments: [...(record.value.comments || []), optimisticComment] } }
          : record,
      );
      setCommentText('');
      setActionMessage(copy('commentAdded'));
      void loadTask({ silent: true });
    } catch (err) {
      if (current()) setActionMessage(getApiErrorMessage(err, { locale, fallbackMessage: copy('commentError') }));
    } finally {
      if (current()) setSubmittingComment(false);
    }
  }, [commentText, loadTask, scope, selectionKey, submittingComment, task, taskId, user, copy, locale]);

  if (!taskId) return null;

  const tags = normalizeTagList(task?.tags ?? []);
  const context = (location.state as { deliveryContext?: DeliveryDrawerContext } | null)?.deliveryContext;
  const delivery =
    fromDelivery &&
    task &&
    context?.productId === currentProductId &&
    context.validationRevision === validationRevision &&
    context.item.id === task.id &&
    context.item.workType === 'Task'
      ? context
      : null;

  return (
    <GlobalObjectDrawerShell
      theme={theme}
      open={Boolean(taskId)}
      onClose={closeDrawer}
      eyebrow="Workspace Object · Task"
      title={task?.title || taskKey(taskId)}
      subtitle={`${taskKey(taskId)} · ${copy('drawerSubtitle')}`}
      actions={
        <button
          type="button"
          onClick={openFullTaskPage}
          disabled={!task || loading}
          className={`rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50 ${workspace.buttonSecondary}`}
        >
          {copy('openFull')}
        </button>
      }
    >
      <div>
        {loading ? (
          <div className="flex h-full min-h-[320px] items-center justify-center">
            <div className={`rounded-xl border px-4 py-3 text-sm font-semibold ${workspace.modal}`}>
              {copy('taskLoading')}
            </div>
          </div>
        ) : error ? (
          <div
            className={`rounded-xl border px-4 py-4 border-red-200 bg-red-50 text-red-700 dark:border-red-500/25 dark:bg-red-950/25 dark:text-red-200`}
          >
            <p className="text-sm font-semibold">{error}</p>
            <button
              type="button"
              onClick={() => void loadTask()}
              className={`mt-3 rounded border px-3 py-2 text-xs ${workspace.buttonSecondary}`}
            >
              {copy('retry')}
            </button>
          </div>
        ) : task ? (
          <div className="space-y-4">
            {fromDelivery && <DeliveryDrawerSignals item={delivery?.item} theme={theme} />}
            <DeliveryFollowups
              productId={task.productId ?? currentProductId}
              workType="Task"
              workId={task.id}
              userId={user?.userId}
              enabled={fromDelivery ? (delivery?.followUps ?? false) : undefined}
              locale={locale}
              theme={theme}
            />
            <div className="flex flex-wrap items-center gap-2">
              {statusLabel && (
                <span
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/25 dark:bg-blue-950/35 dark:text-blue-300`}
                >
                  {statusLabel}
                </span>
              )}
              <span className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${priorityTone(task.priority)}`}>
                {task.priority || '-'}
              </span>
              {task.storyPoints != null ? (
                <span className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${workspace.badge}`}>
                  {task.storyPoints} SP
                </span>
              ) : null}
              {task.sprintName ? (
                <span className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${workspace.badge}`}>
                  {task.sprintName}
                </span>
              ) : null}
            </div>

            <section
              className={`rounded-xl border px-4 py-4 border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/55`}
            >
              <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${workspace.textMuted}`}>
                {copy('overview')}
              </p>
              <p className={`mt-3 whitespace-pre-wrap text-sm leading-6 ${workspace.textPrimary}`}>
                {task.description?.trim() || copy('descriptionEmpty')}
              </p>
            </section>

            <div className="grid gap-3 sm:grid-cols-3">
              {[
                [copy('assignee'), taskAssigneeLabel(task, locale)],
                [copy('dueDate'), deliveryDueDate(task.dueDate, locale)],
                [copy('created'), deliveryDate(task.createdAt, locale)],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className={`rounded-xl border px-4 py-3 border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/55`}
                >
                  <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${workspace.textMuted}`}>
                    {label}
                  </p>
                  <p className="mt-1 truncate text-sm font-semibold">{value}</p>
                </div>
              ))}
            </div>

            {tags.length ? (
              <section className="flex flex-wrap gap-2">
                {tags.map(tag => (
                  <span key={tag} className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${workspace.badge}`}>
                    {tag}
                  </span>
                ))}
              </section>
            ) : null}

            <section
              className={`rounded-xl border px-4 py-4 border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/55`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${workspace.textMuted}`}>
                    {copy('commentTitle')}
                  </p>
                  <p className={`mt-1 text-xs ${workspace.textSecondary}`}>{copy('drawerSubtitle')}</p>
                </div>
                {actionMessage ? (
                  <span className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${workspace.badge}`}>
                    {actionMessage}
                  </span>
                ) : null}
              </div>
              <div
                className={`mt-3 overflow-hidden rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/55`}
              >
                <textarea
                  ref={commentInput}
                  aria-label={copy('commentTitle')}
                  value={commentText}
                  onChange={event => setCommentText(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                      event.preventDefault();
                      void submitComment();
                    }
                  }}
                  rows={2}
                  className={`min-h-[78px] w-full resize-none border-0 bg-transparent px-3 py-3 text-sm leading-6 outline-none text-slate-900 placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-600`}
                  placeholder={copy('commentHint')}
                />
                <div className={`flex items-center justify-between gap-3 border-t px-3 py-2 ${workspace.border}`}>
                  <span className={`text-[11px] ${workspace.textMuted}`}>
                    {t('deliveryWorkspace.characters', { count: commentText.trim().length })}
                  </span>
                  <button
                    type="button"
                    onClick={() => void submitComment()}
                    disabled={!commentText.trim() || submittingComment}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${commentText.trim() && !submittingComment ? 'bg-blue-600 text-white hover:bg-blue-500' : 'bg-slate-200 text-slate-400 dark:bg-slate-800 dark:text-slate-600'}`}
                  >
                    {submittingComment ? copy('commentLoading') : copy('addComment')}
                  </button>
                </div>
              </div>
            </section>

            <section
              className={`rounded-xl border px-4 py-4 border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/55`}
            >
              <div className="flex items-center justify-between gap-3">
                <p className={`text-[11px] font-semibold uppercase tracking-[0.16em] ${workspace.textMuted}`}>
                  {copy('comments')}
                </p>
                <span className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${workspace.badge}`}>
                  {task.comments?.length || 0}
                </span>
              </div>
              <div className="mt-3 space-y-2">
                {task.comments?.length ? (
                  task.comments.slice(-5).map(comment => (
                    <div
                      key={comment.id}
                      className={`rounded-lg border px-3 py-2 border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/65`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-2">
                          <UserAvatar
                            displayName={comment.author || copy('unknown')}
                            profileImageUrl={comment.avatarUrl || comment.profileImageUrl}
                            size="xs"
                            isDark={isDark}
                          />
                          <p className="truncate text-xs font-semibold">{comment.author || copy('unknown')}</p>
                        </div>
                        <time className={`shrink-0 text-[11px] ${workspace.textMuted}`}>
                          {deliveryDate(comment.createdAt, locale)}
                        </time>
                      </div>
                      <p className={`mt-1 text-sm leading-5 ${workspace.textSecondary}`}>{comment.text}</p>
                    </div>
                  ))
                ) : (
                  <p className={`text-sm ${workspace.textSecondary}`}>{copy('commentEmpty')}</p>
                )}
              </div>
            </section>
          </div>
        ) : null}
      </div>
    </GlobalObjectDrawerShell>
  );
}
