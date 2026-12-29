import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { getGitLabConfigKey } from '../../api/productManagementAdapters';
import type { MemberPermissionsEditor } from '../../hooks/useMemberPermissions';
import {
  ALL_GITLAB_PERMISSION_KEYS,
  GITLAB_PERMISSION_GROUPS,
  PRODUCT_PERMISSION_SCOPE,
  type GitLabPermissionDefinition,
  type GitLabPermissionGroup,
  type GitLabPermissionState,
} from '../../utils/gitLabPermissions';
import type { ProductManagementCopy } from '../../utils/productManagementCopy';
import { FormField } from '../FormField';

type GitLabPermissionsEditor = MemberPermissionsEditor['gitLab'];

// Only a repository can inherit: it takes over the product default.
const PRODUCT_STATES: readonly GitLabPermissionState[] = ['allow', 'deny'];
const REPOSITORY_STATES: readonly GitLabPermissionState[] = ['inherit', 'allow', 'deny'];
const PERMISSION_DEFINITIONS = GITLAB_PERMISSION_GROUPS.flatMap(group => group.items);

function GitLabPermissionField({
  item,
  state,
  options,
  changed,
  onChange,
  copy,
}: {
  item: GitLabPermissionDefinition;
  state: GitLabPermissionState;
  options: readonly GitLabPermissionState[];
  /** The value differs from the saved one. */
  changed: boolean;
  onChange: (state: GitLabPermissionState) => void;
  copy: ProductManagementCopy;
}) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const label = t(item.labelKey);
  return (
    <div
      className={`grid gap-3 rounded-md border px-3 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(150px,190px)] sm:items-start ${workspace.border}`}
    >
      <div className="min-w-0">
        <div className={`text-sm font-semibold ${workspace.textPrimary}`}>{label}</div>
        <div
          id={`pm-permission-description-${item.key}`}
          className={`mt-1 text-xs leading-5 ${workspace.textSecondary}`}
        >
          {t(item.descriptionKey)}
        </div>
        {changed && (
          <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">{t('adminWave.changedField')}</p>
        )}
      </div>
      <select
        value={state}
        onChange={event => onChange(event.target.value as GitLabPermissionState)}
        aria-label={t('productManagement.enterprise.gitlabPermissionAria', {
          label,
        })}
        aria-describedby={`pm-permission-description-${item.key}`}
        className={`w-full min-w-0 rounded-md border px-2 py-2 text-xs ${workspace.input}`}
      >
        {options.map(option => (
          <option key={option} value={option}>
            {copy[option]}
          </option>
        ))}
      </select>
    </div>
  );
}

function GitLabPermissionGroupSection({
  group,
  permissions,
  copy,
}: {
  group: GitLabPermissionGroup;
  permissions: GitLabPermissionsEditor;
  copy: ProductManagementCopy;
}) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const groupAllowed = group.items.filter(item => permissions.states[item.key] === 'allow').length;
  const expanded = permissions.expandedGroups[group.id] ?? false;
  return (
    <section className={`overflow-hidden rounded-md border ${workspace.surfaceSoft}`}>
      <button
        type="button"
        onClick={() => permissions.setGroupExpanded(group.id, !expanded)}
        className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition ${workspace.hover}`}
        aria-expanded={expanded}
      >
        <span className="min-w-0">
          <span className={`block text-sm font-semibold ${workspace.textPrimary}`}>{t(group.titleKey)}</span>
          <span className={`mt-0.5 block text-xs ${workspace.textSecondary}`}>
            {t('productManagement.enterprise.permissionsAllowedGroupSummary', {
              allowed: groupAllowed,
              total: group.items.length,
            })}
          </span>
        </span>
        <span className={`shrink-0 text-lg leading-none ${workspace.textMuted}`}>{expanded ? '-' : '+'}</span>
      </button>
      {expanded && (
        <div className={`grid gap-2 border-t p-3 ${workspace.border}`}>
          {group.items.map(item => (
            <GitLabPermissionField
              key={item.key}
              item={item}
              options={permissions.scope === PRODUCT_PERMISSION_SCOPE ? PRODUCT_STATES : REPOSITORY_STATES}
              state={
                permissions.states[item.key] || (permissions.scope === PRODUCT_PERMISSION_SCOPE ? 'deny' : 'inherit')
              }
              changed={permissions.states[item.key] !== permissions.savedStates[item.key]}
              onChange={state => permissions.changeState(item.key, state)}
              copy={copy}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/** What the server currently grants, after combining product default, repository and role. */
function EffectivePermissions({
  permissions,
  copy,
}: {
  permissions: GitLabPermissionsEditor;
  copy: ProductManagementCopy;
}) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const { effectivePermissions, showEffectivePreview } = permissions;
  const allowedCount = effectivePermissions.filter(permission => permission.allowed).length;
  const inheritedCount = ALL_GITLAB_PERMISSION_KEYS.filter(key => permissions.savedStates[key] === 'inherit').length;
  return (
    <aside className={`rounded-md border p-4 ${workspace.surfaceSoft}`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className={`text-sm font-semibold ${workspace.textPrimary}`}>{copy.effectivePermissions}</div>
          <p className={`mt-1 text-xs leading-5 ${workspace.textSecondary}`}>
            {permissions.dirty
              ? copy.gitlabEffectivePermissionsDirtyDescription
              : copy.gitlabEffectivePermissionsDescription}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-600">
            {t('productManagement.enterprise.allowedCount', { count: allowedCount })}
          </span>
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold bg-tr-surface-hover text-tr-text-secondary`}>
            {t('productManagement.enterprise.deniedCount', { count: effectivePermissions.length - allowedCount })}
          </span>
          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold bg-tr-surface-hover text-tr-text-secondary`}>
            {t('productManagement.enterprise.inheritedCount', {
              count: inheritedCount,
            })}
          </span>
          <button
            type="button"
            aria-expanded={showEffectivePreview}
            onClick={() => permissions.toggleEffectivePreview()}
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${workspace.buttonSecondary}`}
          >
            {showEffectivePreview ? copy.hideEffectivePermissions : copy.viewEffectivePermissions}
          </button>
        </div>
      </div>
      {showEffectivePreview && (
        <div className="mt-3 space-y-2">
          {effectivePermissions.length === 0 ? (
            <p className={`text-xs leading-5 ${workspace.textSecondary}`}>{copy.noGitLabPermissionPreview}</p>
          ) : (
            effectivePermissions.map(permission => {
              const definition = PERMISSION_DEFINITIONS.find(item => item.key === permission.permission);
              const label = definition ? t(definition.labelKey) : permission.permission;
              return (
                <div
                  key={permission.permission}
                  className="grid gap-2 rounded-md border px-3 py-2.5 text-xs sm:grid-cols-[minmax(0,1fr)_110px_160px] sm:items-center"
                >
                  <span className={`min-w-0 break-words font-medium ${workspace.textPrimary}`}>{label}</span>
                  <span
                    className={`w-fit rounded-md px-2 py-1 font-semibold ${permission.allowed ? 'bg-emerald-500/10 text-emerald-600' : 'bg-slate-500/10 text-slate-500'}`}
                  >
                    {permission.allowed ? copy.allow : copy.deny}
                  </span>
                  <span className={`min-w-0 break-words ${workspace.textSecondary}`}>
                    {permission.source || copy.defaultDeny}
                  </span>
                </div>
              );
            })
          )}
        </div>
      )}
    </aside>
  );
}

/** GitLab rights, either the product default or the override of one repository. */
export function GitLabPermissionsPanel({
  permissions,
  saving,
  copy,
}: {
  permissions: GitLabPermissionsEditor;
  saving: boolean;
  copy: ProductManagementCopy;
}) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const { repositories } = permissions;
  const productScope = permissions.scope === PRODUCT_PERMISSION_SCOPE;
  return (
    <div className="space-y-4">
      <div className="space-y-4">
        <div>
          <h3 className={`text-base font-semibold ${workspace.textPrimary}`}>{copy.gitlabIntegrationTitle}</h3>
          <p className={`mt-1 text-sm leading-6 ${workspace.textSecondary}`}>{copy.gitlabIntegrationDescription}</p>
        </div>
        <div
          className={`rounded-md border px-3 py-2 text-xs font-semibold ${workspace.surfaceSoft} ${workspace.textSecondary}`}
        >
          {t('productManagement.enterprise.gitlabPermissionsAllowedSummary', {
            allowed: ALL_GITLAB_PERMISSION_KEYS.filter(key => permissions.states[key] === 'allow').length,
            total: ALL_GITLAB_PERMISSION_KEYS.length,
          })}
        </div>
        <div className={`rounded-md border p-4 ${workspace.surfaceSoft}`}>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(240px,320px)]">
            <div className="min-w-0 space-y-3">
              <div className={`text-[11px] font-bold uppercase tracking-[0.16em] ${workspace.textMuted}`}>
                {copy.permissionScope}
              </div>
              <select
                aria-label={copy.gitlabPermissionScopeAria}
                value={productScope ? 'product' : 'repository'}
                onChange={event => {
                  const next =
                    event.target.value === PRODUCT_PERMISSION_SCOPE
                      ? PRODUCT_PERMISSION_SCOPE
                      : String(repositories[0]?.id ?? '');
                  if (next) void permissions.changeScope(next);
                }}
                className={`w-full min-w-0 rounded-md border px-2 py-2 text-sm ${workspace.input}`}
              >
                <option value="product">{copy.productDefault}</option>
                <option value="repository" disabled={repositories.length === 0}>
                  {copy.repositoryOverride}
                </option>
              </select>
              <p className={`text-xs leading-5 ${workspace.textSecondary}`}>
                {productScope ? copy.gitlabProductDefaultHint : copy.gitlabRepositoryOverrideHint}
              </p>
            </div>
            <div className="min-w-0">
              <FormField label={copy.repository} theme={theme}>
                <select
                  value={productScope ? '' : permissions.scope}
                  onChange={event => void permissions.changeScope(event.target.value)}
                  aria-label={copy.selectRepository}
                  disabled={saving || productScope || repositories.length === 0}
                  className={`w-full rounded-md border px-3.5 py-2.5 text-sm outline-none transition disabled:cursor-not-allowed disabled:opacity-60 ${workspace.input}`}
                >
                  <option value="">{repositories.length ? copy.selectRepository : copy.noRepositoriesConnected}</option>
                  {repositories.map(config => (
                    <option key={config.id ?? getGitLabConfigKey(config)} value={String(config.id)}>
                      {(config.projectName || config.projectId) + (config.baseUrl ? ` - ${config.baseUrl}` : '')}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
          </div>
        </div>
        <div className="grid gap-3">
          {GITLAB_PERMISSION_GROUPS.map(group => (
            <GitLabPermissionGroupSection key={group.id} group={group} permissions={permissions} copy={copy} />
          ))}
        </div>
      </div>
      <EffectivePermissions permissions={permissions} copy={copy} />
    </div>
  );
}
