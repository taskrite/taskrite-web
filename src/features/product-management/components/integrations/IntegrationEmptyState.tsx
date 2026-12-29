import type { IntegrationFilters } from '../../hooks/useIntegrationFilters';
import type { IntegrationHubCopy } from '../../utils/integrationCopy';
import { ProductIcon } from '../ProductIcon';

function emptyStateContent(filters: IntegrationFilters, connected: boolean, copy: IntegrationHubCopy) {
  if (filters.allConnected) {
    return {
      title: copy.allConnected,
      hint: copy.allConnectedHint,
      action: copy.connected,
      onAction: () => filters.setTab('connected'),
    };
  }
  const reset = { action: copy.reset, onAction: filters.reset };
  if (filters.tab === 'connected' && !connected) {
    return { title: copy.noConnected, hint: copy.noConnectedHint, ...reset };
  }
  return { title: copy.empty, hint: copy.emptyHint, ...reset };
}

/** Why the chosen tab and filters show nothing, with the way out. */
export function IntegrationEmptyState({
  filters,
  connected,
  copy,
}: {
  filters: IntegrationFilters;
  connected: boolean;
  copy: IntegrationHubCopy;
}) {
  const { title, hint, action, onAction } = emptyStateContent(filters, connected, copy);
  return (
    <div className="ih-empty">
      <ProductIcon name="integrations" />
      <h3>{title}</h3>
      <p>{hint}</p>
      <button type="button" onClick={onAction}>
        {action}
      </button>
    </div>
  );
}
