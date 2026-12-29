import type { QueryClient } from '@tanstack/react-query';
import type { User } from '@/context/AuthContext';
import { translate } from '@/i18n';
import { field, intOrNull, text, textOrNull } from '@/lib/api/payload';
import { getProfileImageValue } from '@/lib/images/profileImageUrl';
import { createTaskComment, deleteTaskComment } from '../api/taskApi';
import { taskQueryKeys } from '../api/taskQueries';
import type { ProjectUserOption, Task } from '../types';
import { mergeTaskCommentsNewestFirst, toLocalDateTimeString } from '../utils/realtime/taskManagementStateUtils';
import { isScopeExpired } from './lib/taskScope';
import { useTaskDraft } from './useTaskDraft';
import type { TaskFeedback } from './useTaskFeedback';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

type CommentAuthor = { name: string; avatarUrl: string | null; userId: number | null };

/** The comment the server saved; what its answer leaves out comes from what was just written. */
const readSavedComment = (result: unknown, author: CommentAuthor, commentText: string) => {
  const saved = field(result, 'comment', 'data', 'item') ?? result;
  const clientSortAt = Date.now();
  return {
    id: Number(field(saved, 'Id', 'id') ?? Date.now()),
    author: text(saved, ['Author', 'author'], author.name),
    authorId: intOrNull(saved, 'AuthorId', 'authorId', 'PrincipalId', 'principalId'),
    authorType: text(saved, ['AuthorType', 'authorType'], 'USER'),
    authorUserId: intOrNull(saved, 'AuthorUserId', 'authorUserId') ?? author.userId,
    avatarUrl: getProfileImageValue(saved) || author.avatarUrl || null,
    profileImageUrl: textOrNull(saved, 'ProfileImageUrl', 'profileImageUrl'),
    text: text(saved, ['Text', 'text'], commentText),
    createdAt: text(saved, ['CreatedAt', 'createdAt'], toLocalDateTimeString()),
    clientSortAt,
  };
};

type TaskCommentsOptions = {
  user: User | null;
  projectUsers: ProjectUserOption[];
  workspace: Pick<TaskWorkspaceState, 'selectedTask' | 'setTasks' | 'setSelectedTask' | 'deletedCommentIdsRef'>;
  queryClient: QueryClient;
  feedback: Pick<TaskFeedback, 'locale' | 'reportError'>;
};

/** Writes and deletes comments of the open task. */
export function useTaskComments({
  user,
  projectUsers,
  workspace: { selectedTask, setTasks, setSelectedTask, deletedCommentIdsRef },
  queryClient,
  feedback: { locale, reportError },
}: TaskCommentsOptions) {
  const [commentText, setCommentText, clearSentComment] = useTaskDraft(selectedTask?.id);
  const member = projectUsers.find(candidate => candidate.userId === user?.userId);
  const commentComposerName =
    member?.name?.trim() || user?.name || user?.username || translate(locale, 'ui.useTaskManagementComputedState.user');
  const commentComposerAvatarUrl = member?.avatarUrl || member?.profileImageUrl || null;

  const changeComments = (taskId: number, change: (comments: Task['comments']) => Task['comments']) => {
    const update = (task: Task): Task => ({ ...task, comments: change(task.comments || []) });
    setTasks(current => current.map(task => (task.id === taskId ? update(task) : task)));
    setSelectedTask(current => (current?.id === taskId ? update(current) : current));
  };

  const refreshCachedTask = (taskId: number) => {
    void queryClient.invalidateQueries({ queryKey: taskQueryKeys.comments(taskId) });
    void queryClient.invalidateQueries({ queryKey: taskQueryKeys.detail(taskId) });
  };

  const handleAddComment = async () => {
    if (!commentText.trim() || !selectedTask || !user) return;

    try {
      const result = await createTaskComment(selectedTask.id, { author: commentComposerName, text: commentText });
      const author = { name: commentComposerName, avatarUrl: commentComposerAvatarUrl, userId: user.userId ?? null };
      const newComment = readSavedComment(result, author, commentText);
      changeComments(selectedTask.id, comments => {
        deletedCommentIdsRef.current.delete(Number(newComment.id));
        return mergeTaskCommentsNewestFirst(
          [newComment],
          Array.isArray(comments) ? comments : [],
          deletedCommentIdsRef.current,
        );
      });
      refreshCachedTask(selectedTask.id);
      clearSentComment(commentText);
    } catch (error) {
      if (isScopeExpired(error)) return;
      console.error('Comment add error:', error);
      reportError(error);
    }
  };

  const handleDeleteComment = async (taskId: number, commentId: number) => {
    if (!user?.userId) return;

    try {
      await deleteTaskComment(taskId, commentId);
      deletedCommentIdsRef.current.add(Number(commentId));
      changeComments(taskId, comments => comments.filter(comment => Number(comment.id) !== Number(commentId)));
      refreshCachedTask(taskId);
    } catch (error) {
      if (isScopeExpired(error)) return;
      console.error('Comment delete error:', error);
      reportError(error);
    }
  };

  return {
    commentText,
    setCommentText,
    commentComposerName,
    commentComposerAvatarUrl,
    handleAddComment,
    handleDeleteComment,
  };
}
