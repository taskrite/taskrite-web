export type GitLabPermissionState = 'inherit' | 'allow' | 'deny';
export type GitLabPermissionStates = Record<string, GitLabPermissionState>;

export type GitLabPermissionDefinition = {
  key: string;
  labelKey: string;
  descriptionKey: string;
};

export type GitLabPermissionGroup = {
  id: string;
  titleKey: string;
  items: GitLabPermissionDefinition[];
};

export const GITLAB_PERMISSION_GROUPS: GitLabPermissionGroup[] = [
  {
    id: 'repository',
    titleKey: 'productManagement.enterprise.gitlabPermissionGroups.repository',
    items: [
      {
        key: 'gitlab.repository.view',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.repositoryView',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.repositoryView',
      },
    ],
  },
  {
    id: 'merge-requests',
    titleKey: 'productManagement.enterprise.gitlabPermissionGroups.mergeRequests',
    items: [
      {
        key: 'gitlab.mr.view',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.mrView',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.mrView',
      },
      {
        key: 'gitlab.mr.create',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.mrCreate',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.mrCreate',
      },
      {
        key: 'gitlab.mr.comment',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.mrComment',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.mrComment',
      },
      {
        key: 'gitlab.mr.review',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.mrReview',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.mrReview',
      },
      {
        key: 'gitlab.mr.merge',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.mrMerge',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.mrMerge',
      },
      {
        key: 'gitlab.mr.close',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.mrClose',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.mrClose',
      },
    ],
  },
  {
    id: 'pipelines',
    titleKey: 'productManagement.enterprise.gitlabPermissionGroups.pipelines',
    items: [
      {
        key: 'gitlab.pipeline.view',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.pipelineView',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.pipelineView',
      },
      {
        key: 'gitlab.pipeline.logs.view',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.pipelineLogsView',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.pipelineLogsView',
      },
      {
        key: 'gitlab.pipeline.retry',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.pipelineRetry',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.pipelineRetry',
      },
      {
        key: 'gitlab.pipeline.cancel',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.pipelineCancel',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.pipelineCancel',
      },
      {
        key: 'gitlab.pipeline.play',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.pipelinePlay',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.pipelinePlay',
      },
    ],
  },
  {
    id: 'artifacts',
    titleKey: 'productManagement.enterprise.gitlabPermissionGroups.artifacts',
    items: [
      {
        key: 'gitlab.artifact.view',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.artifactView',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.artifactView',
      },
      {
        key: 'gitlab.artifact.download',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.artifactDownload',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.artifactDownload',
      },
    ],
  },
  {
    id: 'task-integration',
    titleKey: 'productManagement.enterprise.gitlabPermissionGroups.taskIntegration',
    items: [
      {
        key: 'gitlab.task.link',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.taskLink',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.taskLink',
      },
      {
        key: 'gitlab.task.unlink',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.taskUnlink',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.taskUnlink',
      },
    ],
  },
  {
    id: 'administration',
    titleKey: 'productManagement.enterprise.gitlabPermissionGroups.administration',
    items: [
      {
        key: 'gitlab.integration.manage',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.integrationManage',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.integrationManage',
      },
      {
        key: 'gitlab.permissions.manage',
        labelKey: 'productManagement.enterprise.gitlabPermissionLabels.permissionsManage',
        descriptionKey: 'productManagement.enterprise.gitlabPermissionDescriptions.permissionsManage',
      },
    ],
  },
];

export const ALL_GITLAB_PERMISSION_KEYS = GITLAB_PERMISSION_GROUPS.flatMap(group => group.items.map(item => item.key));

/** Permission scope of the editor: the product default, or the id of one connected repository. */
export const PRODUCT_PERMISSION_SCOPE = 'product';

/**
 * Repository (GitLab config) id a permission scope refers to: `null` for the product default,
 * `undefined` when the scope is not a usable repository id.
 */
export function permissionScopeConfigId(scope: string): number | null | undefined {
  if (scope === PRODUCT_PERMISSION_SCOPE) return null;
  const configId = Number(scope);
  return Number.isFinite(configId) && configId > 0 ? configId : undefined;
}
