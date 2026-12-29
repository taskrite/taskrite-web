import { translate } from '@/i18n';
import type { MergeRequestFilters } from '../hooks/useMergeRequestFilters';
import { useWorkspaceView } from '../hooks/useWorkspaceView';
import { authorLabel, distinctLabels } from '../utils/mergeRequestQueue';
import { getConfigLabel } from '../utils/workspaceHelpers';
import { workspaceText } from '../utils/workspaceText';
import type { GitLabConfig, MergeRequestFilter, MergeRequestItem, SortMode } from '../types';

type MergeRequestFilterBarProps = {
  configs: GitLabConfig[];
  mergeRequests: MergeRequestItem[];
  filters: MergeRequestFilters;
  /** Null while the list is unknown. */
  matchCount: number | null;
};

export function MergeRequestFilterBar({ configs, mergeRequests, filters, matchCount }: MergeRequestFilterBarProps) {
  const { locale, t, workspace, inputClass } = useWorkspaceView();
  const { criteria } = filters;
  return (
    <div className="gl-filterbar mt-5">
      <input
        aria-label={t('gitlabWorkspace.search')}
        value={criteria.searchQuery}
        onChange={event => filters.setSearchQuery(event.target.value)}
        className={inputClass}
        placeholder={translate(locale, 'gitlabWorkspace.text77')}
      />
      <select
        aria-label={t('gitlabWorkspace.stateFilter')}
        value={criteria.state}
        onChange={event => filters.setState(event.target.value as MergeRequestFilter)}
        className={inputClass}
      >
        <option value="opened">{translate(locale, 'gitlabWorkspace.text78')}</option>
        <option value="merged">{translate(locale, 'gitlabWorkspace.text169')}</option>
        <option value="closed">{translate(locale, 'gitlabWorkspace.text170')}</option>
        <option value="all">{translate(locale, 'gitlabWorkspace.text79')}</option>
      </select>
      <select
        aria-label={t('gitlabWorkspace.repository')}
        value={criteria.configId}
        onChange={event => filters.setConfigId(Number(event.target.value))}
        className={inputClass}
      >
        <option value={0}>{translate(locale, 'gitlabWorkspace.text80')}</option>
        {configs.map(config => (
          <option key={config.id} value={config.id}>
            {getConfigLabel(config)}
          </option>
        ))}
      </select>
      <select
        aria-label={t('gitlabWorkspace.author')}
        value={criteria.author}
        onChange={event => filters.setAuthor(event.target.value)}
        className={inputClass}
      >
        <option value="all">{translate(locale, 'gitlabWorkspace.text81')}</option>
        {distinctLabels(mergeRequests, authorLabel).map(name => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
      <select
        aria-label={t('gitlabWorkspace.sort')}
        value={criteria.sortMode}
        onChange={event => filters.setSortMode(event.target.value as SortMode)}
        className={inputClass}
      >
        <option value="updated-desc">{translate(locale, 'gitlabWorkspace.text83')}</option>
        <option value="updated-asc">{translate(locale, 'gitlabWorkspace.text84')}</option>
        <option value="title-asc">{translate(locale, 'gitlabWorkspace.text57')}</option>
      </select>
      {matchCount !== null && (
        <div role="status" className={`flex items-center justify-end text-sm ${workspace.textSecondary}`}>
          {matchCount} / {mergeRequests.length} {translate(locale, 'gitlabWorkspace.text85')}
        </div>
      )}
    </div>
  );
}

type FilterChip = { active: boolean; label: string; clear: () => void };

/** One removable chip per filter that differs from its default. */
export function MergeRequestFilterChips({
  configs,
  filters,
  onReset,
}: {
  configs: GitLabConfig[];
  filters: MergeRequestFilters;
  onReset: () => void;
}) {
  const { locale, t } = useWorkspaceView();
  const { criteria } = filters;
  const repository = configs.find(config => config.id === criteria.configId);
  const query = criteria.searchQuery.trim();
  const chips: FilterChip[] = [
    { active: query !== '', label: query, clear: () => filters.setSearchQuery('') },
    {
      active: criteria.state !== 'opened',
      label: workspaceText(locale, criteria.state),
      clear: () => filters.setState('opened'),
    },
    {
      active: repository !== undefined,
      label: repository ? getConfigLabel(repository) : '',
      clear: () => filters.setConfigId(0),
    },
    {
      active: criteria.author !== 'all',
      label: `${t('gitlabWorkspace.author')} · ${criteria.author}`,
      clear: () => filters.setAuthor('all'),
    },
    {
      active: criteria.sortMode !== 'updated-desc',
      label: t('gitlabWorkspace.sort'),
      clear: () => filters.setSortMode('updated-desc'),
    },
  ];
  const activeChips = chips.filter(chip => chip.active);
  if (activeChips.length === 0) return null;
  return (
    <div className="gl-filter-chips mt-3">
      {activeChips.map(({ label, clear }, index) => (
        <button
          key={index} // By position: after a chip is removed keyboard focus stays on the next one.
          type="button"
          aria-label={`${locale === 'tr' ? 'Filtreyi kaldır' : 'Remove filter'} · ${label}`}
          onClick={clear}
        >
          {label} ×
        </button>
      ))}
      <button type="button" onClick={onReset}>
        {locale === 'tr' ? 'Filtreleri sıfırla' : 'Reset filters'}
      </button>
    </div>
  );
}
