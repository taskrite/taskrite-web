import React from 'react';
import { translate } from '@/i18n';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { useAsyncScope, useLatestRequest } from '@/hooks/useAsyncScope';
import {
  assertOk,
  fetchDiscussions,
  postDiscussion,
  postDiscussionNote,
  putDiscussionResolved,
} from '../api/gitLabApi';
import { gitLabErrorMessage } from '../utils/workspaceModel';
import type { GitLabDiscussion, GitLabDiscussionNote, MergeRequestItem } from '../types';

type UseMergeRequestDiscussionsOptions = {
  productId: number | null;
  /** Key of the route scope: drafts and answers never outlive the opened page. */
  routeScopeKey: string;
  mergeRequest: MergeRequestItem | null;
  canComment: boolean;
  canReview: boolean;
};

/** GitLab discussions of the opened merge request, including the unsent comment and reply texts. */
export function useMergeRequestDiscussions({
  productId,
  routeScopeKey,
  mergeRequest,
  canComment,
  canReview,
}: UseMergeRequestDiscussionsOptions) {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const [discussions, setDiscussions] = React.useState<GitLabDiscussion[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [newComment, setNewComment] = React.useState('');
  const [replies, setReplies] = React.useState<Record<string, string>>({});
  const scope = useAsyncScope(
    `${routeScopeKey}:${mergeRequest?.configId}:${mergeRequest?.iid}:${canComment}:${canReview}`,
  );
  const listRequest = useLatestRequest(scope);

  const notifyFailure = React.useCallback(
    (error: unknown, fallbackKey: string) =>
      addNotification(gitLabErrorMessage(error, locale, translate(locale, fallbackKey)), 'error'),
    [addNotification, locale],
  );

  const load = React.useCallback(
    async (item: Pick<MergeRequestItem, 'configId' | 'iid'>) => {
      if (!productId) return;
      const request = listRequest.begin();
      setLoading(true);
      try {
        const items = await fetchDiscussions(productId, item, request.signal);
        if (request.isCurrent()) setDiscussions(items);
      } catch (error: unknown) {
        if (!request.isCurrent()) return;
        setDiscussions([]);
        notifyFailure(error, 'gitlabWorkspace.text202');
      } finally {
        if (request.isCurrent()) setLoading(false);
      }
    },
    [productId, listRequest, notifyFailure],
  );

  React.useLayoutEffect(() => {
    setDiscussions([]);
    setLoading(false);
    setNewComment('');
    setReplies({});
  }, [scope.key]);

  const configId = mergeRequest?.configId;
  const iid = mergeRequest?.iid;
  React.useEffect(() => {
    if (!configId || !iid) return;
    void load({ configId, iid });
  }, [load, configId, iid]);

  /** Sends a change and reloads the list, unless the user moved on to another merge request meanwhile. */
  const submit = async (
    target: MergeRequestItem,
    send: () => Promise<Response>,
    { failureKey, onSent }: { failureKey: string; onSent?: () => void },
  ) => {
    const ownsDiscussions = scope.capture();
    try {
      const response = await send();
      if (!ownsDiscussions()) return;
      assertOk(response);
      onSent?.();
      await load(target);
    } catch (error: unknown) {
      if (ownsDiscussions()) notifyFailure(error, failureKey);
    }
  };

  const createDiscussion = async () => {
    const body = newComment.trim();
    if (!productId || !mergeRequest || !body) return;
    if (!canComment) {
      addNotification(translate(locale, 'gitlabWorkspace.text203'), 'warning');
      return;
    }
    await submit(mergeRequest, () => postDiscussion(productId, mergeRequest, body), {
      failureKey: 'gitlabWorkspace.text204',
      onSent: () => setNewComment(''),
    });
  };

  const setReply = (discussionId: string, text: string) =>
    setReplies(previous => ({ ...previous, [discussionId]: text }));

  const sendReply = async (discussionId: string) => {
    const body = replies[discussionId]?.trim();
    if (!productId || !mergeRequest || !body) return;
    if (!canComment) {
      addNotification(translate(locale, 'gitlabWorkspace.text205'), 'warning');
      return;
    }
    await submit(mergeRequest, () => postDiscussionNote(productId, mergeRequest, discussionId, body), {
      failureKey: 'gitlabWorkspace.text206',
      onSent: () => setReply(discussionId, ''),
    });
  };

  const toggleResolved = async (discussion: GitLabDiscussion, note: GitLabDiscussionNote) => {
    if (!productId || !mergeRequest || !note.resolvable) return;
    if (!canReview) {
      addNotification(translate(locale, 'gitlabWorkspace.text207'), 'warning');
      return;
    }
    const target = { discussionId: discussion.id, noteId: note.id };
    await submit(mergeRequest, () => putDiscussionResolved(productId, mergeRequest, target, !note.resolved), {
      failureKey: 'gitlabWorkspace.text208',
    });
  };

  return {
    discussions,
    loading,
    newComment,
    setNewComment,
    replies,
    setReply,
    reload: () => (mergeRequest ? load(mergeRequest) : Promise.resolve()),
    createDiscussion,
    sendReply,
    toggleResolved,
    canComment,
    canReview,
  };
}

export type MergeRequestDiscussionsState = ReturnType<typeof useMergeRequestDiscussions>;
