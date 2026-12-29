import type React from 'react';
import RequestErrorNotice from '@/components/feedback/RequestErrorNotice';
import { useGitLabConnectionForm } from '../hooks/useGitLabConnectionForm';
import { useIntegrationFilters } from '../hooks/useIntegrationFilters';
import type { GitLabFormState, GitLabIntegrationConfig } from '../types';
import { integrationHubCopy } from '../utils/integrationCopy';
import { GitLabConnectionDrawer } from './integrations/GitLabConnectionDrawer';
import { GitLabIntegrationCard } from './integrations/GitLabIntegrationCard';
import { IntegrationEmptyState } from './integrations/IntegrationEmptyState';
import { IntegrationToolbar } from './integrations/IntegrationToolbar';
import { ProductIcon } from './ProductIcon';
import './integrationHub.css';

type Props = {
  productId: number;
  theme: 'light' | 'dark';
  locale: string;
  canManage: boolean;
  configs: GitLabIntegrationConfig[];
  selectedConfig: GitLabIntegrationConfig | null;
  form: GitLabFormState;
  onFormChange: React.Dispatch<React.SetStateAction<GitLabFormState>>;
  loading: boolean;
  saving: boolean;
  deleting: boolean;
  failure: { status?: number } | null;
  onSelect: (config: GitLabIntegrationConfig) => void;
  onNew: () => void;
  onClearDraft: () => void;
  onSave: () => Promise<boolean>;
  onDisconnect: (config: GitLabIntegrationConfig) => Promise<boolean>;
  onRetry: () => void;
};

/** Integrations tab of a product: the catalog, the saved GitLab connections and their form. */
export function ProductIntegrationHub({
  productId,
  theme,
  locale,
  canManage,
  configs,
  selectedConfig,
  form,
  onFormChange,
  loading,
  saving,
  deleting,
  failure,
  onSelect,
  onNew,
  onClearDraft,
  onSave,
  onDisconnect,
  onRetry,
}: Props) {
  const copy = integrationHubCopy(locale);
  const busy = saving || deleting;
  const failed = Boolean(failure);
  const blocked = !canManage || failure?.status === 403 || failure?.status === 401;
  const actionsDisabled = loading || busy || failed;
  const connection = useGitLabConnectionForm({
    productId,
    configs,
    selectedConfig,
    form,
    blocked,
    busy,
    loading,
    failed,
    discardQuestion: copy.discard,
    onSelect,
    onNew,
    onClearDraft,
    onSave,
  });
  const headingId = `${connection.formId}-heading`;
  // Never render another product's cached connection metadata.
  const connections = configs.filter(config => config.productId === productId);
  const connected = connections.length > 0;
  const firstLoad = loading && !connected;
  const filters = useIntegrationFilters(connections, locale, copy);
  const showConnections = filters.tab === 'connected';

  const failureNotice = failure && <RequestErrorNotice source="gitlab" status={failure.status} onRetry={onRetry} />;
  if (blocked) return failureNotice;

  return (
    <section className="integration-hub" data-theme={theme} aria-labelledby={headingId}>
      <header className="ih-heading">
        <div>
          <h2 id={headingId}>{copy.title}</h2>
          <p>{copy.subtitle}</p>
        </div>
        {!loading && !failed && (
          <span className="ih-summary">
            <ProductIcon name="integrations" />
            {connections.length} {copy.connections}
          </span>
        )}
      </header>
      <IntegrationToolbar filters={filters} connectedProviders={Number(connected)} copy={copy} />
      {failureNotice}
      {firstLoad && (
        <div className="ih-skeleton" role="status" aria-label={copy.loading}>
          <div />
          <div />
          <div />
        </div>
      )}
      {!filters.providerVisible && <IntegrationEmptyState filters={filters} connected={connected} copy={copy} />}
      <div className={showConnections ? 'ih-connected' : 'ih-catalog'}>
        {!firstLoad && filters.providerVisible && (
          <GitLabIntegrationCard
            connectionCount={connections.length}
            visibleConnections={filters.matchingConnections}
            showConnections={showConnections}
            statusKnown={!failed && !loading}
            disabled={actionsDisabled}
            copy={copy}
            onShowConnections={() => filters.setTab('connected')}
            onAdd={connection.openNew}
            onEdit={connection.openEdit}
            onDisconnect={config => void onDisconnect(config)}
          />
        )}
      </div>
      {connected && <p className="ih-saved-note">{copy.savedNote}</p>}
      {connection.open && (
        <GitLabConnectionDrawer
          connection={connection}
          form={form}
          editing={selectedConfig !== null}
          hasToken={Boolean(selectedConfig?.hasToken)}
          busy={busy}
          saving={saving}
          submitDisabled={actionsDisabled}
          theme={theme}
          copy={copy}
          onFormChange={onFormChange}
        />
      )}
    </section>
  );
}
