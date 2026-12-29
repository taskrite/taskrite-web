import { EnterpriseMetaPill, PageHeader } from '@/components/layout/EnterpriseShell';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { translate } from '@/i18n';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { formatDateTime, getConfigLabel } from '../utils/workspaceHelpers';
import type { GitLabConfig } from '../types';

type WorkspaceHeaderProps = {
  productName: string;
  syncing: boolean;
  degraded: boolean;
  /** Left out while no repository is connected: there is nothing to filter, refresh or create. */
  controls?: HeaderControlsProps;
};

type HeaderControlsProps = {
  configs: GitLabConfig[];
  selectedConfigId: number;
  onSelectConfig: (configId: number) => void;
  mergeRequestsSyncAt: string | null;
  /** Undefined in sections that do not show pipelines. */
  pipelinesSyncAt?: string | null;
  syncing: boolean;
  onRefresh: () => void;
  canCreate: boolean;
  onCreate: () => void;
};

export function WorkspaceHeader({ productName, syncing, degraded, controls }: WorkspaceHeaderProps) {
  const { theme, locale, t } = useWorkspaceView();
  const healthLabel = degraded ? t('gitlabWorkspace.degraded') : t('gitlabWorkspace.workspace');
  return (
    <PageHeader
      theme={theme}
      flush
      title={t('gitlabWorkspace.title')}
      description={translate(locale, 'ui.gitLabWorkspace.mergeRequestsReviewsPipelines')}
      breadcrumb={[productName || translate(locale, 'gitlabWorkspace.text189'), 'GitLab']}
      meta={
        <EnterpriseMetaPill theme={theme}>{syncing ? t('gitlabWorkspace.syncing') : healthLabel}</EnterpriseMetaPill>
      }
      actions={controls ? <HeaderControls {...controls} /> : undefined}
    />
  );
}

function HeaderControls({
  configs,
  selectedConfigId,
  onSelectConfig,
  mergeRequestsSyncAt,
  pipelinesSyncAt,
  syncing,
  onRefresh,
  canCreate,
  onCreate,
}: HeaderControlsProps) {
  const { theme, locale, t, workspace } = useWorkspaceView();
  return (
    <>
      <select
        aria-label={t('gitlabWorkspace.repository')}
        value={selectedConfigId}
        onChange={event => onSelectConfig(Number(event.target.value))}
        className={`h-9 max-w-[220px] rounded-md border px-2 text-xs ${workspace.input}`}
      >
        <option value={0}>{t('gitlabWorkspace.allRepositories')}</option>
        {configs.map(config => (
          <option key={config.id} value={config.id}>
            {getConfigLabel(config)}
          </option>
        ))}
      </select>
      <span className={`self-center text-xs ${workspace.textSecondary}`}>
        MR · {mergeRequestsSyncAt ? formatDateTime(mergeRequestsSyncAt, locale) : '—'}
      </span>
      {pipelinesSyncAt !== undefined && (
        <span className={`self-center text-xs ${workspace.textSecondary}`}>
          Pipeline · {pipelinesSyncAt ? formatDateTime(pipelinesSyncAt, locale) : '—'}
        </span>
      )}
      <button
        type="button"
        disabled={syncing}
        onClick={onRefresh}
        className={`inline-flex h-8 items-center rounded-md border px-3 text-xs font-semibold ${workspace.buttonSecondary}`}
      >
        {translate(locale, 'gitlabWorkspace.text0')}
      </button>
      <EnterpriseButton
        theme={theme}
        variant="primary"
        size="compact"
        onClick={onCreate}
        disabled={!canCreate}
        title={!canCreate ? translate(locale, 'gitlabWorkspace.text212') : undefined}
      >
        {translate(locale, 'gitlabWorkspace.text1')}
      </EnterpriseButton>
    </>
  );
}
