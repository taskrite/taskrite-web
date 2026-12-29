export type DeploymentMode = 'SaaS' | 'Enterprise';

const DEFAULT_DEPLOYMENT_MODE: DeploymentMode = 'Enterprise';

function normalizeDeploymentMode(value?: string): DeploymentMode {
  const normalized = value?.trim().toLowerCase();
  if (normalized === 'saas') return 'SaaS';
  if (normalized === 'enterprise') return 'Enterprise';
  return DEFAULT_DEPLOYMENT_MODE;
}

const deploymentMode = normalizeDeploymentMode(import.meta.env.VITE_DEPLOYMENT_MODE);
export const isSaaSDeployment = deploymentMode === 'SaaS';
export const isEnterpriseDeployment = deploymentMode === 'Enterprise';
