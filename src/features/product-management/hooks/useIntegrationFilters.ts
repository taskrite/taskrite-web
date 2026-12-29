import React from 'react';
import type { GitLabIntegrationConfig } from '../types';
import type { IntegrationHubCopy } from '../utils/integrationCopy';

export type IntegrationTab = 'all' | 'connected' | 'available';
export type IntegrationCategoryFilter = 'all' | 'development';

/** Tab, search and category of the integration catalog, whose only provider is GitLab. */
export function useIntegrationFilters(
  connections: GitLabIntegrationConfig[],
  locale: string,
  copy: IntegrationHubCopy,
) {
  const [tab, setTab] = React.useState<IntegrationTab>('all');
  const [search, setSearch] = React.useState('');
  const [category, setCategory] = React.useState<IntegrationCategoryFilter>('all');

  const connected = connections.length > 0;
  const caseLocale = locale === 'tr' ? 'tr' : 'en';
  const query = search.trim().toLocaleLowerCase(caseLocale);
  const matches = (value: string) => value.toLocaleLowerCase(caseLocale).includes(query);

  const providerMatches = matches(`GitLab ${copy.providerDescription} ${copy.development}`);
  const matchingConnections = connections.filter(
    config => providerMatches || matches(`${config.projectName || ''} ${config.projectId} ${config.baseUrl}`),
  );
  const inTab = tab === 'all' || (tab === 'connected') === connected;

  return {
    tab,
    setTab,
    search,
    setSearch,
    category,
    setCategory,
    matchingConnections,
    // GitLab is in the "development" category, so no category choice hides it.
    providerVisible: inTab && (providerMatches || matchingConnections.length > 0),
    /** The "available" tab is empty because everything is connected, not because of a filter. */
    allConnected: tab === 'available' && connected && !query && category === 'all',
    reset: () => {
      setSearch('');
      setCategory('all');
      if (tab === 'connected' && !connected) setTab('available');
    },
  };
}

export type IntegrationFilters = ReturnType<typeof useIntegrationFilters>;
