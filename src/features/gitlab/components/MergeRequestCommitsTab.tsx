import { translate } from '@/i18n';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { formatDateTime } from '../utils/workspaceHelpers';
import type { MergeRequestItem } from '../types';
import { AvatarPill, EmptyWorkspaceState, GitLabLink, StatusBadge } from './WorkspacePrimitives';

const SHORT_SHA_LENGTH = 8;

type Commit = NonNullable<MergeRequestItem['commits']>[number];

export function MergeRequestCommitsTab({ mergeRequest }: { mergeRequest: MergeRequestItem }) {
  const { locale } = useWorkspaceView();
  return (
    <div className="grid gap-4">
      {mergeRequest.commits?.length ? (
        mergeRequest.commits.map(commit => (
          <CommitCard key={commit.sha} commit={commit} branch={mergeRequest.sourceBranch || '-'} />
        ))
      ) : (
        <EmptyWorkspaceState
          title={translate(locale, 'gitlabWorkspace.text136')}
          description={translate(locale, 'gitlabWorkspace.text137')}
        />
      )}
    </div>
  );
}

function CommitCard({ commit, branch }: { commit: Commit; branch: string }) {
  const { theme, locale, workspace } = useWorkspaceView();
  const shaClass = theme === 'dark' ? 'bg-emerald-500/10 text-emerald-200' : 'bg-emerald-50 text-emerald-700';
  return (
    <div className={`rounded-md border px-5 py-4 transition ${workspace.surfaceSoft}`}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <AvatarPill name={commit.authorName} />
            <div className="min-w-0">
              <div className={`truncate text-sm font-semibold ${workspace.textPrimary}`}>
                {commit.title || commit.message || '-'}
              </div>
              <div className={`mt-1 flex flex-wrap items-center gap-2 text-xs ${workspace.textSecondary}`}>
                <span>{commit.authorName}</span>
                <span>·</span>
                <span>{formatDateTime(commit.committedDate, locale)}</span>
                <StatusBadge label={branch} tone="neutral" />
              </div>
            </div>
          </div>
          {commit.message && commit.message !== commit.title ? (
            <div className={`mt-3 whitespace-pre-wrap text-sm leading-6 ${workspace.textSecondary}`}>
              {commit.message}
            </div>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${shaClass}`}>
            {commit.shortSha || commit.sha.slice(0, SHORT_SHA_LENGTH)}
          </span>
          {commit.webUrl ? (
            <GitLabLink
              href={commit.webUrl}
              className={`rounded-md border px-3 py-2 text-sm font-semibold ${workspace.buttonSecondary}`}
            >
              {translate(locale, 'gitlabWorkspace.text78')}
            </GitLabLink>
          ) : null}
        </div>
      </div>
    </div>
  );
}
