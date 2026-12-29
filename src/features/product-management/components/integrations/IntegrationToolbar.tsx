import type { IntegrationCategoryFilter, IntegrationFilters, IntegrationTab } from '../../hooks/useIntegrationFilters';
import type { IntegrationHubCopy } from '../../utils/integrationCopy';

const TABS: readonly IntegrationTab[] = ['all', 'connected', 'available'];

/** Tabs, search box and category select above the catalog. */
export function IntegrationToolbar({
  filters,
  connectedProviders,
  copy,
}: {
  filters: IntegrationFilters;
  connectedProviders: number;
  copy: IntegrationHubCopy;
}) {
  return (
    <>
      <div className="ih-tabs" role="group" aria-label={copy.title}>
        {TABS.map(value => (
          <button type="button" key={value} aria-pressed={filters.tab === value} onClick={() => filters.setTab(value)}>
            {copy[value]}
            {value === 'connected' && <span>{connectedProviders}</span>}
          </button>
        ))}
      </div>
      <div className="ih-filters">
        <label className="ih-search">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            type="search"
            aria-label={copy.search}
            value={filters.search}
            onChange={event => filters.setSearch(event.target.value)}
            placeholder={copy.search}
          />
        </label>
        <select
          aria-label={copy.categories}
          value={filters.category}
          onChange={event => filters.setCategory(event.target.value as IntegrationCategoryFilter)}
        >
          <option value="all">{copy.allCategories}</option>
          <option value="development">{copy.development}</option>
        </select>
      </div>
    </>
  );
}
