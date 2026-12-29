import { translate } from '@/i18n';
import type { MergeRequestDiscussionsState } from '../hooks/useMergeRequestDiscussions';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { formatDateTime } from '../utils/workspaceHelpers';
import type { GitLabDiscussion, GitLabDiscussionNote } from '../types';
import { SectionEyebrow } from './WorkspacePrimitives';

export function MergeRequestDiscussions({
  discussions: state,
  isListEmpty,
}: {
  discussions: MergeRequestDiscussionsState;
  isListEmpty: boolean;
}) {
  const { locale, t, workspace, inputClass } = useWorkspaceView();
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text173')}</SectionEyebrow>
        <button
          type="button"
          onClick={() => void state.reload()}
          className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold ${workspace.buttonSecondary}`}
        >
          {translate(locale, 'gitlabWorkspace.text0')}
        </button>
      </div>
      <div className="mt-4 space-y-3">
        {isListEmpty ? <p className={`text-sm ${workspace.textSecondary}`}>{t('gitlabWorkspace.noRequests')}</p> : null}
        <textarea
          value={state.newComment}
          onChange={event => state.setNewComment(event.target.value)}
          className={`${inputClass} min-h-[90px] py-2`}
          placeholder={translate(locale, 'gitlabWorkspace.text126')}
        />
        <button
          type="button"
          onClick={() => void state.createDiscussion()}
          disabled={!state.newComment.trim() || !state.canComment}
          title={!state.canComment ? translate(locale, 'gitlabWorkspace.text217') : undefined}
          className={`rounded-md px-3 py-2 text-sm font-semibold ${workspace.buttonPrimary} disabled:opacity-50`}
        >
          {translate(locale, 'gitlabWorkspace.text127')}
        </button>
      </div>

      <div className="mt-5 space-y-4">
        <DiscussionList state={state} />
      </div>
    </>
  );
}

function DiscussionList({ state }: { state: MergeRequestDiscussionsState }) {
  const { locale, workspace } = useWorkspaceView();
  if (state.loading || state.discussions.length === 0) {
    return (
      <div className={`text-sm ${workspace.textSecondary}`}>
        {translate(locale, state.loading ? 'gitlabWorkspace.text128' : 'gitlabWorkspace.text129')}
      </div>
    );
  }
  return state.discussions.map(discussion => (
    <DiscussionThread
      key={discussion.id}
      discussion={discussion}
      reply={state.replies[discussion.id] || ''}
      canReply={state.canComment}
      canResolve={state.canReview}
      onReplyChange={text => state.setReply(discussion.id, text)}
      onSendReply={() => void state.sendReply(discussion.id)}
      onToggleResolved={note => void state.toggleResolved(discussion, note)}
    />
  ));
}

function DiscussionThread({
  discussion,
  reply,
  canReply,
  canResolve,
  onReplyChange,
  onSendReply,
  onToggleResolved,
}: {
  discussion: GitLabDiscussion;
  reply: string;
  canReply: boolean;
  canResolve: boolean;
  onReplyChange: (text: string) => void;
  onSendReply: () => void;
  onToggleResolved: (note: GitLabDiscussionNote) => void;
}) {
  const { locale, workspace, inputClass } = useWorkspaceView();
  const isResolved = discussion.notes[0]?.resolved;
  return (
    <div className={`rounded-md border p-3 ${workspace.border}`}>
      <div className="space-y-3">
        {discussion.notes.map(note => (
          <DiscussionNote
            key={note.id}
            note={note}
            canResolve={canResolve}
            onToggleResolved={() => onToggleResolved(note)}
          />
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <input
          value={reply}
          onChange={event => onReplyChange(event.target.value)}
          className={`${inputClass} py-2`}
          placeholder={translate(locale, isResolved ? 'gitlabWorkspace.text132' : 'gitlabWorkspace.text133')}
        />
        <button
          type="button"
          onClick={onSendReply}
          disabled={!canReply || !reply.trim()}
          title={!canReply ? translate(locale, 'gitlabWorkspace.text217') : undefined}
          className={`rounded-md border px-3 py-2 text-sm font-semibold ${workspace.buttonSecondary} disabled:opacity-50`}
        >
          {translate(locale, 'gitlabWorkspace.text134')}
        </button>
      </div>
    </div>
  );
}

function DiscussionNote({
  note,
  canResolve,
  onToggleResolved,
}: {
  note: GitLabDiscussionNote;
  canResolve: boolean;
  onToggleResolved: () => void;
}) {
  const { locale, workspace, tileClass } = useWorkspaceView();
  return (
    <div className={`rounded-md px-3 py-3 ${tileClass}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className={`text-sm font-semibold ${workspace.textPrimary}`}>
            {note.authorName || note.authorUsername || 'GitLab'}
          </div>
          <div className={`mt-1 text-xs ${workspace.textSecondary}`}>
            {formatDateTime(note.createdAt, locale)}
            {note.filePath ? ` · ${note.filePath}:${note.newLine || note.oldLine || ''}` : ''}
          </div>
        </div>
        {note.resolvable ? (
          <button
            type="button"
            onClick={onToggleResolved}
            disabled={!canResolve}
            title={!canResolve ? translate(locale, 'gitlabWorkspace.text218') : undefined}
            className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold ${workspace.buttonSecondary} disabled:opacity-50`}
          >
            {translate(locale, note.resolved ? 'gitlabWorkspace.text130' : 'gitlabWorkspace.text131')}
          </button>
        ) : null}
      </div>
      <div className={`mt-3 whitespace-pre-wrap text-sm leading-6 ${workspace.textPrimary}`}>{note.body}</div>
    </div>
  );
}
