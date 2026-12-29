import { translate } from '@/i18n';
import type { MergeRequestAction } from '../api/gitLabApi';
import type { useMergeRequestDetail } from '../hooks/useMergeRequestDetail';
import type { MergeRequestDiscussionsState } from '../hooks/useMergeRequestDiscussions';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { approvalsText, getMergeTone, getPipelineTone, getReviewTone } from '../utils/workspaceHelpers';
import type { MergeRequestDetailTab, MergeRequestItem, RelatedTaskMatch } from '../types';
import { MergeRequestChangesTab } from './MergeRequestChangesTab';
import { MergeRequestCommitsTab } from './MergeRequestCommitsTab';
import { MergeRequestOverviewTab } from './MergeRequestOverviewTab';
import { MergeRequestPipelineTab } from './MergeRequestPipelineTab';
import { EmptyWorkspaceState, GitLabLink, SectionEyebrow, StatusBadge } from './WorkspacePrimitives';

type MergeRequestDetailProps = {
  mergeRequest: MergeRequestItem;
  detail: ReturnType<typeof useMergeRequestDetail>;
  discussions: MergeRequestDiscussionsState;
  relatedTask: RelatedTaskMatch;
  /** The merge request list is empty, which the discussion panel mentions. */
  isListEmpty: boolean;
  onOpenTask: (taskHref: string) => void;
  onClose: () => void;
};

export function MergeRequestDetail(props: MergeRequestDetailProps) {
  const { workspace } = useWorkspaceView();
  return (
    <section className={`rounded-md border p-5 md:p-6 ${workspace.surface}`}>
      <MergeRequestDetailBody {...props} />
    </section>
  );
}

function MergeRequestDetailBody({
  mergeRequest,
  detail,
  discussions,
  relatedTask,
  isListEmpty,
  onOpenTask,
  onClose,
}: MergeRequestDetailProps) {
  const { locale, workspace } = useWorkspaceView();
  if (detail.loading) {
    return (
      <EmptyWorkspaceState
        title={translate(locale, 'gitlabWorkspace.text88')}
        description={translate(locale, 'gitlabWorkspace.text89')}
      />
    );
  }
  if (detail.error) {
    return (
      <EmptyWorkspaceState
        title={translate(locale, 'gitlabWorkspace.text90')}
        description={detail.error}
        action={
          <button
            type="button"
            onClick={onClose}
            className={`rounded-md border px-4 py-2.5 text-sm font-semibold ${workspace.buttonSecondary}`}
          >
            {translate(locale, 'gitlabWorkspace.text91')}
          </button>
        }
      />
    );
  }
  const actions = {
    canApprove: detail.canApprove,
    canReject: detail.canReject,
    running: detail.runningAction,
    onRun: (action: MergeRequestAction) => void detail.runAction(action),
  };
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <DetailHeading mergeRequest={mergeRequest} onClose={onClose} />
        <DetailActions {...actions} canMerge={detail.canMerge} webUrl={mergeRequest.webUrl} />
      </div>
      <DetailTabs
        current={detail.tab}
        onSelect={detail.setTab}
        counts={{
          overview: null,
          commits: mergeRequest.commits?.length || 0,
          pipelines: mergeRequest.pipelineStatus ? 1 : 0,
          changes: detail.files.length,
        }}
      />

      {detail.tab === 'overview' ? (
        <MergeRequestOverviewTab
          mergeRequest={mergeRequest}
          relatedTask={relatedTask}
          discussions={discussions}
          actions={actions}
          isListEmpty={isListEmpty}
          onOpenTask={onOpenTask}
        />
      ) : null}
      {detail.tab === 'commits' ? <MergeRequestCommitsTab mergeRequest={mergeRequest} /> : null}
      {detail.tab === 'pipelines' ? <MergeRequestPipelineTab mergeRequest={mergeRequest} /> : null}
      {detail.tab === 'changes' ? (
        <MergeRequestChangesTab
          files={detail.files}
          selectedFile={detail.selectedFile}
          onSelectFile={detail.selectFile}
        />
      ) : null}
    </div>
  );
}

function DetailHeading({ mergeRequest, onClose }: Pick<MergeRequestDetailProps, 'mergeRequest' | 'onClose'>) {
  const { theme, locale, workspace } = useWorkspaceView();
  const branchClass = `rounded-full px-2.5 py-1 ${theme === 'dark' ? 'bg-slate-950 text-slate-300' : 'bg-slate-100 text-slate-700'}`;
  return (
    <div className="min-w-0">
      <button
        type="button"
        onClick={onClose}
        className={`mb-4 inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-semibold ${workspace.buttonSecondary}`}
      >
        {translate(locale, 'gitlabWorkspace.text91')}
      </button>
      <SectionEyebrow>
        {mergeRequest.projectName || mergeRequest.projectId} · !{mergeRequest.iid}
      </SectionEyebrow>
      <h2 className={`mt-1 text-2xl font-semibold tracking-tight ${workspace.textPrimary}`}>{mergeRequest.title}</h2>
      <div className={`mt-3 flex flex-wrap items-center gap-2 text-xs ${workspace.textSecondary}`}>
        <StatusBadge label={mergeRequest.state} tone={getMergeTone(mergeRequest)} />
        <StatusBadge
          label={mergeRequest.pipelineStatus || translate(locale, 'gitlabWorkspace.text179')}
          tone={getPipelineTone(mergeRequest.pipelineStatus)}
        />
        <StatusBadge
          label={approvalsText(mergeRequest, {
            complete: translate(locale, 'gitlabWorkspace.text92'),
            pending: translate(locale, 'gitlabWorkspace.text93'),
          })}
          tone={getReviewTone(mergeRequest)}
        />
        <span className={branchClass}>{mergeRequest.sourceBranch || '-'}</span>
        <span>→</span>
        <span className={branchClass}>{mergeRequest.targetBranch || '-'}</span>
      </div>
    </div>
  );
}

const HEADER_ACTIONS: Array<{ action: MergeRequestAction; tone: string; labelKey: string; runningKey: string }> = [
  {
    action: 'approve',
    tone: 'gl-action-primary',
    labelKey: 'gitlabWorkspace.text94',
    runningKey: 'gitlabActions.approving',
  },
  {
    action: 'reject',
    tone: 'gl-action-danger',
    labelKey: 'gitlabWorkspace.text95',
    runningKey: 'gitlabActions.withdrawing',
  },
  {
    action: 'merge',
    tone: 'gl-action-primary',
    labelKey: 'gitlabWorkspace.text186',
    runningKey: 'gitlabActions.merging',
  },
];

function DetailActions({
  canApprove,
  canReject,
  canMerge,
  running,
  onRun,
  webUrl,
}: {
  canApprove: boolean;
  canReject: boolean;
  canMerge: boolean;
  running: MergeRequestAction | null;
  onRun: (action: MergeRequestAction) => void;
  webUrl?: string | null;
}) {
  const { locale, workspace } = useWorkspaceView();
  const isAllowed: Record<MergeRequestAction, boolean> = { approve: canApprove, reject: canReject, merge: canMerge };
  return (
    <div className="flex flex-wrap gap-2">
      {HEADER_ACTIONS.filter(({ action }) => isAllowed[action]).map(({ action, tone, labelKey, runningKey }) => (
        <button
          key={action}
          type="button"
          onClick={() => onRun(action)}
          disabled={running !== null}
          className={`gl-action ${tone}`}
        >
          {translate(locale, running === action ? runningKey : labelKey)}
        </button>
      ))}
      {webUrl ? (
        <GitLabLink
          href={webUrl}
          className={`rounded-md border px-4 py-2.5 text-sm font-semibold ${workspace.buttonSecondary}`}
        >
          {translate(locale, 'gitlabWorkspace.text96')}
        </GitLabLink>
      ) : null}
    </div>
  );
}

const DETAIL_TABS: Array<{ id: MergeRequestDetailTab; labelKey: string }> = [
  { id: 'overview', labelKey: 'gitlabWorkspace.text2' },
  { id: 'commits', labelKey: 'gitlabWorkspace.text97' },
  { id: 'pipelines', labelKey: 'gitlabWorkspace.text5' },
  { id: 'changes', labelKey: 'gitlabWorkspace.text98' },
];

function DetailTabs({
  current,
  onSelect,
  counts,
}: {
  current: MergeRequestDetailTab;
  onSelect: (tab: MergeRequestDetailTab) => void;
  counts: Record<MergeRequestDetailTab, number | null>;
}) {
  const { theme, locale, workspace } = useWorkspaceView();
  const activeClass = theme === 'dark' ? 'bg-slate-100 text-slate-900' : 'bg-slate-900 text-white';
  const countClass = theme === 'dark' ? 'bg-slate-800 text-slate-300' : 'bg-white/80 text-slate-700';
  return (
    <div className={`flex flex-wrap gap-2 border-b pb-3 ${workspace.border}`}>
      {DETAIL_TABS.map(({ id, labelKey }) => (
        <button
          key={id}
          type="button"
          onClick={() => onSelect(id)}
          className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold transition ${current === id ? activeClass : workspace.buttonGhost}`}
        >
          <span>{translate(locale, labelKey)}</span>
          {counts[id] !== null ? (
            <span className={`rounded-full px-2 py-0.5 text-[11px] ${countClass}`}>{counts[id]}</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
