import { getGitLabConfigKey } from '../../api/productManagementAdapters';
import type { GitLabIntegrationConfig } from '../../types';
import type { IntegrationHubCopy } from '../../utils/integrationCopy';
import { ProductIcon } from '../ProductIcon';
import { GitLabLogo } from './GitLabLogo';

function ConnectionRow({
  config,
  disabled,
  copy,
  onEdit,
  onDisconnect,
}: {
  config: GitLabIntegrationConfig;
  disabled: boolean;
  copy: IntegrationHubCopy;
  onEdit: () => void;
  onDisconnect: () => void;
}) {
  const name = config.projectName || config.projectId;
  return (
    <div className="ih-connection">
      <div className="ih-connection-identity">
        <strong>{name}</strong>
        <span>{config.projectId}</span>
        <span>{config.baseUrl}</span>
      </div>
      <span className={`ih-status ${config.isActive ? 'is-active' : ''}`}>
        {config.isActive ? copy.active : copy.inactive}
      </span>
      <div className="ih-connection-actions">
        <button
          type="button"
          className="pm-button pm-button-secondary"
          disabled={disabled}
          aria-label={`${copy.manage}: ${name}`}
          onClick={onEdit}
        >
          {copy.manage}
        </button>
        <button
          type="button"
          className="ih-disconnect"
          disabled={disabled}
          aria-label={`${copy.disconnect}: ${name}`}
          onClick={onDisconnect}
        >
          {copy.disconnect}
        </button>
      </div>
    </div>
  );
}

/** Catalog card of GitLab; on the "connected" tab it lists the saved connections instead of one action. */
export function GitLabIntegrationCard({
  connectionCount,
  visibleConnections,
  showConnections,
  statusKnown,
  disabled,
  copy,
  onShowConnections,
  onAdd,
  onEdit,
  onDisconnect,
}: {
  connectionCount: number;
  /** Connections that match the search. */
  visibleConnections: GitLabIntegrationConfig[];
  showConnections: boolean;
  statusKnown: boolean;
  disabled: boolean;
  copy: IntegrationHubCopy;
  onShowConnections: () => void;
  onAdd: () => void;
  onEdit: (config: GitLabIntegrationConfig) => void;
  onDisconnect: (config: GitLabIntegrationConfig) => void;
}) {
  const connected = connectionCount > 0;
  const configurationStatus = connected ? copy.configured : copy.notConfigured;
  return (
    <article className="ih-card">
      <div className="ih-card-top">
        <span className="ih-logo-box">
          <GitLabLogo />
        </span>
        <span className="ih-status">{statusKnown ? configurationStatus : copy.statusUnknown}</span>
      </div>
      <h3>GitLab</h3>
      <p className="ih-description">{copy.providerDescription}</p>
      <p className="ih-saved-note">{copy.verificationUnavailable}</p>
      {showConnections ? (
        <div className="ih-connections">
          <div className="ih-connection-heading">
            <span>
              {connectionCount} {copy.connections}
            </span>
            <button type="button" className="pm-button pm-button-secondary" disabled={disabled} onClick={onAdd}>
              <ProductIcon name="plus" />
              {copy.add}
            </button>
          </div>
          {visibleConnections.map(config => (
            <ConnectionRow
              key={getGitLabConfigKey(config)}
              config={config}
              disabled={disabled}
              copy={copy}
              onEdit={() => onEdit(config)}
              onDisconnect={() => onDisconnect(config)}
            />
          ))}
        </div>
      ) : (
        <div className="ih-card-bottom">
          <span className="ih-category">{copy.development}</span>
          <button
            type="button"
            className={`pm-button ${connected ? 'pm-button-secondary' : 'pm-button-primary'}`}
            disabled={disabled}
            onClick={connected ? onShowConnections : onAdd}
          >
            {connected ? copy.manage : copy.connect}
            <ProductIcon name="arrow" />
          </button>
        </div>
      )}
    </article>
  );
}
