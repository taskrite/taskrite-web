import type { GitLabIntegrationConfig } from '../../types';
import { field, text } from '@/lib/api/payload';

/** Shared by task and product management: accepts `{ configs }`, an array, or a single config, in either casing. */
export function normalizeGitLabConfigs(data: unknown, currentProductId?: number | null): GitLabIntegrationConfig[] {
  const configs = field(data, 'configs');
  const rawItems: unknown[] = Array.isArray(configs) ? configs : Array.isArray(data) ? data : data ? [data] : [];

  return rawItems
    .map((item): GitLabIntegrationConfig => ({
      id: field(item, 'id', 'Id') as GitLabIntegrationConfig['id'],
      productId: Number(field(item, 'productId', 'ProductId') ?? currentProductId ?? 0) || 0,
      provider: field(item, 'provider', 'Provider') as GitLabIntegrationConfig['provider'],
      baseUrl: text(item, ['baseUrl', 'BaseUrl']).trim(),
      projectName: text(item, ['projectName', 'ProjectName']).trim() || null,
      projectId: text(item, ['projectId', 'ProjectId']).trim(),
      defaultBranch: (field(item, 'defaultBranch', 'DefaultBranch') ??
        null) as GitLabIntegrationConfig['defaultBranch'],
      isActive: Boolean(field(item, 'isActive', 'IsActive') ?? true),
      hasToken: Boolean(field(item, 'hasToken', 'HasToken')),
    }))
    .filter(item => item.baseUrl && item.projectId);
}

export function getGitLabConfigKey(config: Pick<GitLabIntegrationConfig, 'id' | 'baseUrl' | 'projectId'>) {
  return String(config.id ?? `${config.baseUrl}::${config.projectId}`);
}

/** UI admission only; backend still verifies current mapping, token and TaskLink permission. */
export function branchGitLabConfigs(configs: GitLabIntegrationConfig[], productId: number | null | undefined) {
  return productId
    ? configs.filter(
        config =>
          config.productId === productId &&
          config.isActive &&
          config.hasToken === true &&
          (!config.provider || config.provider.toLowerCase() === 'gitlab') &&
          Boolean(config.baseUrl.trim() && config.projectId.trim()),
      )
    : [];
}

export function shouldPromptForTaskBranch(
  canLink: boolean,
  columnStatus: string | undefined,
  branchName: string | null | undefined,
  preference: string | null | undefined,
) {
  return (
    canLink &&
    (columnStatus === 'inprogress' || columnStatus === 'review') &&
    !branchName?.trim() &&
    preference !== 'false'
  );
}

export function selectGitLabConfigKey(configs: GitLabIntegrationConfig[], currentKey: string) {
  if (currentKey && configs.some(config => getGitLabConfigKey(config) === currentKey)) {
    return currentKey;
  }

  const fallbackConfig = configs.find(config => config.isActive) ?? configs[0];
  return fallbackConfig ? getGitLabConfigKey(fallbackConfig) : '';
}
