import { getGitLabConfigKey } from '../api/productManagementAdapters';
import type { GitLabFormState, GitLabIntegrationConfig } from '../types';
import type { ProductOpsSignal } from './productManagementViewModel';

export type PreferredGitLabConfig = Pick<GitLabIntegrationConfig, 'id' | 'baseUrl' | 'projectId'>;

/** The connection to edit after a load: the preferred (just saved) one, else the one already selected, else the first. */
export function pickGitLabConfig(
  configs: GitLabIntegrationConfig[],
  preferred: PreferredGitLabConfig | null | undefined,
  selectedKey: string | null,
): GitLabIntegrationConfig {
  const byId = preferred?.id != null ? configs.find(config => config.id === preferred.id) : undefined;
  const byRepository =
    preferred?.baseUrl && preferred.projectId
      ? configs.find(config => config.baseUrl === preferred.baseUrl && config.projectId === preferred.projectId)
      : undefined;
  const bySelection = selectedKey ? configs.find(config => getGitLabConfigKey(config) === selectedKey) : undefined;
  return byId ?? byRepository ?? bySelection ?? configs[0];
}

/** What a product card shows about the connections. */
export function gitLabConnectionSignal(configs: GitLabIntegrationConfig[]): Partial<ProductOpsSignal> {
  return {
    gitlabLoaded: true,
    gitlabConnections: configs.length,
    activeGitlabConnections: configs.filter(config => config.isActive).length,
    gitlabProjectNames: configs.map(config => config.projectName || config.projectId).filter(Boolean),
  };
}

// Always use the backend's existing ID-preserving list contract, including a single connection.
export function buildGitLabConfigPayload(productId: number, configs: GitLabIntegrationConfig[], form: GitLabFormState) {
  if (configs.some(config => config.productId !== productId)) throw new Error('Invalid product scope');
  if (form.id != null && !configs.some(config => config.id === form.id)) throw new Error('Unknown connection');
  const edited: GitLabIntegrationConfig = {
    id: form.id ?? undefined,
    productId,
    provider: 'gitlab',
    baseUrl: form.baseUrl.trim(),
    projectName: form.projectName.trim(),
    projectId: form.projectId.trim(),
    defaultBranch: form.defaultBranch.trim() || null,
    isActive: form.isActive,
  };
  const next =
    form.id != null ? configs.map(config => (config.id === form.id ? edited : config)) : [...configs, edited];
  return {
    productId,
    configs: next.map(config => ({
      id: config.id,
      baseUrl: config.baseUrl,
      projectName: config.projectName,
      projectId: config.projectId,
      defaultBranch: config.defaultBranch,
      isActive: config.isActive,
      ...(getGitLabConfigKey(config) === getGitLabConfigKey(edited) && form.personalAccessToken.trim()
        ? { personalAccessToken: form.personalAccessToken.trim() }
        : {}),
    })),
  };
}

export function gitLabFormErrors(form: GitLabFormState, config: GitLabIntegrationConfig | null) {
  const errors: Partial<Record<keyof GitLabFormState, 'required' | 'invalidUrl' | 'originToken'>> = {};
  for (const field of ['baseUrl', 'projectName', 'projectId'] as const)
    if (!form[field].trim()) errors[field] = 'required';
  let origin: string | undefined;
  try {
    const url = new URL(form.baseUrl);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)
      throw new Error();
    origin = url.origin;
  } catch {
    if (form.baseUrl.trim()) errors.baseUrl = 'invalidUrl';
  }
  if (!config?.hasToken && !form.personalAccessToken.trim()) errors.personalAccessToken = 'required';
  if (config?.hasToken && origin && !form.personalAccessToken.trim()) {
    try {
      if (new URL(config.baseUrl).origin !== origin) errors.personalAccessToken = 'originToken';
    } catch {
      errors.personalAccessToken = 'originToken';
    }
  }
  return errors;
}
