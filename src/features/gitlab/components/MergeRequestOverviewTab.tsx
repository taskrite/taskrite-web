import { translate } from '@/i18n';
import type { MergeRequestAction } from '../api/gitLabApi';
import type { MergeRequestDiscussionsState } from '../hooks/useMergeRequestDiscussions';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { approvalsPendingText, approvalsText, formatDateTime, gitLabStatusText } from '../utils/workspaceHelpers';
import type { MergeRequestItem, RelatedTaskMatch } from '../types';
import { LinkedTaskCard } from './LinkedTaskCard';
import { MergeRequestDiscussions } from './MergeRequestDiscussions';
import { FactTile, SectionEyebrow } from './WorkspacePrimitives';

type ReviewActions = {
  canApprove: boolean;
  canReject: boolean;
  running: MergeRequestAction | null;
  onRun: (action: MergeRequestAction) => void;
};

type MergeRequestOverviewTabProps = {
  mergeRequest: MergeRequestItem;
  relatedTask: RelatedTaskMatch;
  discussions: MergeRequestDiscussionsState;
  actions: ReviewActions;
  isListEmpty: boolean;
  onOpenTask: (taskHref: string) => void;
};

export function MergeRequestOverviewTab({
  mergeRequest,
  relatedTask,
  discussions,
  actions,
  isListEmpty,
  onOpenTask,
}: MergeRequestOverviewTabProps) {
  const { locale, workspace } = useWorkspaceView();
  const panelClass = `rounded-md border px-5 py-5 ${workspace.surfaceSoft}`;
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1.15fr)_340px]">
      <div className="space-y-5">
        <section className={panelClass}>
          <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text2')}</SectionEyebrow>
          <MergeRequestFacts mergeRequest={mergeRequest} />
        </section>
        <section className={panelClass}>
          <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text63')}</SectionEyebrow>
          <div className={`mt-3 whitespace-pre-wrap text-sm leading-7 ${workspace.textPrimary}`}>
            {mergeRequest.description?.trim() || translate(locale, 'gitlabWorkspace.text111')}
          </div>
        </section>
        <section className={panelClass}>
          <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text112')}</SectionEyebrow>
          <LinkedTaskCard match={relatedTask} onOpen={onOpenTask} />
        </section>
      </div>

      <aside className="space-y-5">
        <section className={panelClass}>
          <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text123')}</SectionEyebrow>
          <ReviewButtons {...actions} />
        </section>
        <section className={panelClass}>
          <MergeRequestDiscussions discussions={discussions} isListEmpty={isListEmpty} />
        </section>
      </aside>
    </div>
  );
}

function conflictText(hasConflicts: boolean | null | undefined, locale: 'tr' | 'en') {
  if (hasConflicts == null) return '—';
  return translate(locale, hasConflicts ? 'gitlabWorkspace.text108' : 'gitlabWorkspace.text109');
}

function MergeRequestFacts({ mergeRequest: item }: { mergeRequest: MergeRequestItem }) {
  const { locale } = useWorkspaceView();
  const statusOf = (status?: string | null) => gitLabStatusText(locale, status) ?? (status || '-');
  const facts = [
    { labelKey: 'gitlabWorkspace.text56', value: item.projectName || item.projectId || '-' },
    { labelKey: 'gitlabWorkspace.text99', value: item.authorName || item.authorUsername || '-' },
    {
      labelKey: 'gitlabWorkspace.text100',
      value: item.assigneeName || item.assigneeUsername || translate(locale, 'gitlabWorkspace.text101'),
    },
    { labelKey: 'gitlabWorkspace.text102', value: formatDateTime(item.createdAt, locale) },
    { labelKey: 'gitlabWorkspace.text21', value: formatDateTime(item.updatedAt, locale) },
    { labelKey: 'gitlabWorkspace.text103', value: statusOf(item.detailedMergeStatus || item.mergeStatus) },
    { labelKey: 'gitlabWorkspace.text104', value: statusOf(item.pipelineStatus) },
    {
      labelKey: 'gitlabWorkspace.text105',
      value: approvalsText(item, {
        complete: translate(locale, 'gitlabWorkspace.text92'),
        pending: translate(locale, 'gitlabWorkspace.text106'),
      }),
    },
    { labelKey: 'gitlabWorkspace.text107', value: conflictText(item.hasConflicts, locale) },
    {
      labelKey: 'gitlabWorkspace.text110',
      value: approvalsText(item, {
        complete: translate(locale, 'gitlabWorkspace.approvalsComplete'),
        pending: approvalsPendingText(locale, item.approvalsLeft ?? 0),
      }),
    },
    { labelKey: 'gitlabWorkspace.text59', value: item.targetBranch || '-' },
    { labelKey: 'gitlabWorkspace.text58', value: item.sourceBranch || '-' },
  ];
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      {facts.map(({ labelKey, value }) => (
        <FactTile key={labelKey} label={translate(locale, labelKey)}>
          {value}
        </FactTile>
      ))}
    </div>
  );
}

function ReviewButtons({ canApprove, canReject, running, onRun }: ReviewActions) {
  const { locale } = useWorkspaceView();
  return (
    <div className="mt-4 grid gap-2">
      <button
        type="button"
        onClick={() => onRun('approve')}
        disabled={!canApprove || running !== null}
        className="gl-action gl-action-primary"
      >
        {translate(locale, 'gitlabWorkspace.text94')}
      </button>
      {canReject ? (
        <button
          type="button"
          onClick={() => onRun('reject')}
          disabled={running !== null}
          className="gl-action gl-action-danger"
        >
          {translate(locale, 'gitlabWorkspace.text95')}
        </button>
      ) : null}
    </div>
  );
}
