import type { ReactNode } from 'react';
import { translate } from '@/i18n';
import { REPOSITORIES_PAGE_SIZE, type RepositoryDirectory } from '../hooks/useRepositoryDirectory';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import type { RepositoryRow } from '../utils/mergeRequestQueue';
import { getConfigLabel } from '../utils/workspaceHelpers';
import { GitLabLink, SectionEyebrow, StatusBadge } from './WorkspacePrimitives';

type RepositoryActions = {
  onOpenPipelines: (configId: number) => void;
  onOpenMergeRequests: (configId: number) => void;
};

type RepositoriesSectionProps = RepositoryActions & {
  directory: RepositoryDirectory;
  /** False while the merge request list is unknown, so that no open count is invented. */
  countsAvailable: boolean;
};

export function RepositoriesSection({ directory, countsAvailable, ...actions }: RepositoriesSectionProps) {
  const { locale, workspace, inputClass } = useWorkspaceView();
  const { search, setSearch, page, rows } = directory;
  return (
    <section className={`rounded-md border p-5 ${workspace.surface}`}>
      <div>
        <SectionEyebrow>{translate(locale, 'gitlabWorkspace.text48')}</SectionEyebrow>
        <h2 className={`mt-2 text-xl font-semibold ${workspace.textPrimary}`}>
          {translate(locale, 'gitlabWorkspace.text49')}
        </h2>
        <p className={`mt-1 text-sm ${workspace.textSecondary}`}>{translate(locale, 'gitlabWorkspace.text50')}</p>
      </div>
      <label className="mt-4 block max-w-md text-sm">
        {locale === 'tr' ? 'Depo ara' : 'Search repositories'}
        <input type="search" className={inputClass} value={search} onChange={event => setSearch(event.target.value)} />
      </label>
      <div className="gl-repositories mt-5">
        {rows.slice((page - 1) * REPOSITORIES_PAGE_SIZE, page * REPOSITORIES_PAGE_SIZE).map(row => (
          <RepositoryCard key={row.config.id} row={row} countsAvailable={countsAvailable} {...actions} />
        ))}
      </div>
      {rows.length === 0 && (
        <p role="status" className="mt-3">
          {locale === 'tr' ? 'Eşleşen depo yok.' : 'No matching repositories.'}
        </p>
      )}
      {rows.length > REPOSITORIES_PAGE_SIZE && <RepositoryPager directory={directory} />}
    </section>
  );
}

function RepositoryCard({
  row: { config, openCount, latest },
  countsAvailable,
  onOpenPipelines,
  onOpenMergeRequests,
}: RepositoryActions & { row: RepositoryRow; countsAvailable: boolean }) {
  const { locale, t, workspace } = useWorkspaceView();
  const buttonClass = `rounded-md border px-3 py-2 text-sm font-semibold ${workspace.buttonSecondary}`;
  return (
    <article className={`rounded-md border p-4 ${workspace.surfaceSoft}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className={`truncate text-base font-semibold ${workspace.textPrimary}`}>{getConfigLabel(config)}</div>
          <div className={`mt-1 truncate text-xs ${workspace.textSecondary}`}>
            {config.baseUrl} · {translate(locale, 'ui.gitLabWorkspace.projectNumber', { id: config.projectId })}
          </div>
        </div>
        <StatusBadge
          label={config.isActive ? t('gitlabWorkspace.configured') : t('gitlabWorkspace.inactive')}
          tone="neutral"
        />
      </div>
      <p className={`mt-2 text-xs ${workspace.textSecondary}`}>
        {locale === 'tr' ? 'Bağlantı sağlığı bilinmiyor' : 'Connection health unknown'}
      </p>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <RepositoryFact label={translate(locale, 'gitlabWorkspace.text51')}>
          {config.defaultBranch || '-'}
        </RepositoryFact>
        <RepositoryFact label={translate(locale, 'gitlabWorkspace.text52')}>
          {countsAvailable ? openCount : '—'}
        </RepositoryFact>
        <RepositoryFact label={translate(locale, 'gitlabWorkspace.text53')}>
          {latest?.pipelineStatus || '-'}
        </RepositoryFact>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={() => onOpenPipelines(config.id)} className={buttonClass}>
          {t('gitlabWorkspace.pipelines')}
        </button>
        <button type="button" onClick={() => onOpenMergeRequests(config.id)} className={buttonClass}>
          {translate(locale, 'gitlabWorkspace.text54')}
        </button>
        {latest?.pipelineWebUrl ? (
          <GitLabLink href={latest.pipelineWebUrl} className={buttonClass}>
            {translate(locale, 'gitlabWorkspace.text55')}
          </GitLabLink>
        ) : null}
      </div>
    </article>
  );
}

function RepositoryFact({ label, children }: { label: string; children: ReactNode }) {
  const { workspace, tileClass } = useWorkspaceView();
  return (
    <div className={`rounded-md px-3 py-3 ${tileClass}`}>
      <SectionEyebrow>{label}</SectionEyebrow>
      <div className={`mt-1 text-sm font-semibold ${workspace.textPrimary}`}>{children}</div>
    </div>
  );
}

function RepositoryPager({ directory: { page, setPage, rows } }: { directory: RepositoryDirectory }) {
  const { t } = useWorkspaceView();
  return (
    <div className="gl-trace-tools">
      <button type="button" disabled={page === 1} onClick={() => setPage(current => current - 1)}>
        {t('gitlabWorkspace.previous')}
      </button>
      <span role="status">
        {page} / {Math.ceil(rows.length / REPOSITORIES_PAGE_SIZE)}
      </span>
      <button
        type="button"
        disabled={page * REPOSITORIES_PAGE_SIZE >= rows.length}
        onClick={() => setPage(current => current + 1)}
      >
        {t('gitlabWorkspace.next')}
      </button>
    </div>
  );
}
