import { translate } from '@/i18n';
import type { MergeRequestFilters } from '../hooks/useMergeRequestFilters';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import type { GitLabConfig, MergeRequestDetailTab, MergeRequestItem } from '../types';
import { MergeRequestFilterBar, MergeRequestFilterChips } from './MergeRequestFilterBar';
import { MergeRequestTable } from './MergeRequestTable';
import { EmptyWorkspaceState, SectionEyebrow } from './WorkspacePrimitives';

type MergeRequestQueueProps = {
  configs: GitLabConfig[];
  /** Every loaded merge request; `matches` is the filtered and sorted part. */
  mergeRequests: MergeRequestItem[];
  matches: MergeRequestItem[];
  filters: MergeRequestFilters;
  loading: boolean;
  listFailed: boolean;
  /** False while nothing was ever loaded, so that "0 / 0" does not look like a result. */
  countsAvailable: boolean;
  onResetFilters: () => void;
  onOpen: (item: MergeRequestItem, tab?: MergeRequestDetailTab) => void;
};

export function MergeRequestQueue({
  configs,
  mergeRequests,
  matches,
  filters,
  loading,
  listFailed,
  countsAvailable,
  onResetFilters,
  onOpen,
}: MergeRequestQueueProps) {
  const { locale, workspace } = useWorkspaceView();
  return (
    <section className={`rounded-md border p-5 shadow-[0_18px_46px_-42px_rgba(15,23,42,0.38)] ${workspace.surface}`}>
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="min-w-0">
          <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text76')}</SectionEyebrow>
          <div className={`mt-2 text-xl font-semibold tracking-[-0.03em] ${workspace.textPrimary}`}>
            {translate(locale, 'ui.gitLabWorkspace.teamMergeRequestFlow')}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2"></div>
      </div>

      <MergeRequestFilterBar
        configs={configs}
        mergeRequests={mergeRequests}
        filters={filters}
        matchCount={countsAvailable ? matches.length : null}
      />
      <MergeRequestFilterChips configs={configs} filters={filters} onReset={onResetFilters} />

      <div className="mt-5 space-y-4">
        <QueueBody
          isEmptyList={mergeRequests.length === 0}
          matches={matches}
          loading={loading}
          listFailed={listFailed}
          page={filters.page}
          onPageChange={filters.setPage}
          onOpen={onOpen}
        />
      </div>
    </section>
  );
}

function QueueBody({
  isEmptyList,
  matches,
  loading,
  listFailed,
  page,
  onPageChange,
  onOpen,
}: Pick<MergeRequestQueueProps, 'matches' | 'loading' | 'listFailed' | 'onOpen'> & {
  isEmptyList: boolean;
  page: number;
  onPageChange: (page: number) => void;
}) {
  const { locale, t } = useWorkspaceView();
  if (loading) {
    return (
      <EmptyWorkspaceState
        title={translate(locale, 'gitlabWorkspace.text86')}
        description={translate(locale, 'gitlabWorkspace.text87')}
      />
    );
  }
  if (matches.length > 0) {
    return <MergeRequestTable items={matches} page={page} onPageChange={onPageChange} onOpen={onOpen} />;
  }
  // The page already shows the load error; an empty state would read as "there are no merge requests".
  if (listFailed) return null;
  return (
    <EmptyWorkspaceState
      title={isEmptyList ? t('gitlabWorkspace.noRequests') : t('gitlabWorkspace.noMatches')}
      description={t('gitlabWorkspace.queueEmptyHint')}
    />
  );
}
