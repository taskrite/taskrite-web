import { translate } from '@/i18n';
import type { GitLabPipelinesState } from '../hooks/useGitLabPipelines';
import type { PipelineMobileDetail } from '../hooks/usePipelineMobileDetail';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { PIPELINES_PAGE_SIZE } from '../api/gitLabApi';
import { PipelineDetail } from './PipelineDetail';
import { PipelineList } from './PipelineList';
import { SectionEyebrow } from './WorkspacePrimitives';

type PipelinesSectionProps = {
  pipelines: GitLabPipelinesState;
  mobileDetail: PipelineMobileDetail;
  failedOnly: boolean;
  onClearFailedFilter: () => void;
};

export function PipelinesSection({ pipelines, mobileDetail, failedOnly, onClearFailedFilter }: PipelinesSectionProps) {
  const { locale, t, workspace } = useWorkspaceView();
  const { page, setPage, loading } = pipelines;
  return (
    <section className={`rounded-md border p-5 ${workspace.surface}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text27')}</SectionEyebrow>
          <h2 className={`mt-2 text-xl font-semibold ${workspace.textPrimary}`}>
            {translate(locale, 'gitlabWorkspace.text28')}
          </h2>
          <p className={`mt-1 text-sm ${workspace.textSecondary}`}>{translate(locale, 'gitlabWorkspace.text29')}</p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className={workspace.textSecondary}>{t('gitlabWorkspace.pipelinePageHint')}</span>
        {failedOnly && (
          <button type="button" className="rounded-md border px-2 py-1" onClick={onClearFailedFilter}>
            {locale === 'tr' ? 'Başarısız filtresini kaldır' : 'Clear failed filter'}
          </button>
        )}
        <div className="flex items-center gap-3">
          <button type="button" disabled={page === 1 || loading} onClick={() => setPage(current => current - 1)}>
            {t('gitlabWorkspace.previous')}
          </button>
          <span>{page}</span>
          <button
            type="button"
            disabled={pipelines.items.length < PIPELINES_PAGE_SIZE || loading}
            onClick={() => setPage(current => current + 1)}
          >
            {t('gitlabWorkspace.next')}
          </button>
        </div>
      </div>
      <div className="gl-pipeline-grid mt-5" data-detail={mobileDetail.isOpen}>
        <PipelineList
          pipelines={pipelines.items}
          selected={pipelines.selected}
          loading={loading}
          error={pipelines.error}
          onRetry={() => void pipelines.load()}
          onSelect={(pipeline, trigger) => {
            pipelines.select(pipeline);
            mobileDetail.open(trigger);
          }}
        />
        <div className="gl-pipeline-detail min-w-0 space-y-4">
          {pipelines.selected ? (
            <PipelineDetail
              pipeline={pipelines.selected}
              jobs={pipelines.jobs}
              mobileDetail={mobileDetail}
              canCancel={pipelines.canCancel}
              onCancel={pipelines.cancellation.request}
            />
          ) : null}
        </div>
      </div>
    </section>
  );
}
