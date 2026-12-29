import RequestErrorNotice from '@/components/feedback/RequestErrorNotice';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { MemberPermissionsEditor } from '../../hooks/useMemberPermissions';
import { ALL_GITLAB_PERMISSION_KEYS } from '../../utils/gitLabPermissions';
import type { ProductManagementCopy } from '../../utils/productManagementCopy';
import { GitLabPermissionsPanel } from './GitLabPermissionsPanel';
import { ProductPermissionsPanel } from './ProductPermissionsPanel';

/** Edits the product and GitLab rights of the member in `editor.member`. */
export function MemberPermissionsModal({
  open,
  editor,
  productName,
  copy,
}: {
  open: boolean;
  editor: MemberPermissionsEditor;
  productName: string | undefined;
  copy: ProductManagementCopy;
}) {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const { member, loading, saving, failure } = editor;
  const productPermissions = Object.values(editor.product.values);
  const areas = [
    {
      id: 'task-management' as const,
      title: locale === 'tr' ? 'Ürün Operasyonları' : 'Product Operations',
      description:
        locale === 'tr' ? 'Task, sprint, ticket ve Delivery Control' : 'Tasks, sprints, tickets, and Delivery Control',
      allowed: productPermissions.filter(Boolean).length,
      total: productPermissions.length,
    },
    {
      id: 'gitlab' as const,
      title: copy.gitlabIntegrationTitle,
      description: t('adminWave.gitLabArea'),
      allowed: ALL_GITLAB_PERMISSION_KEYS.filter(key => editor.gitLab.states[key] === 'allow').length,
      total: ALL_GITLAB_PERMISSION_KEYS.length,
    },
  ];
  return (
    <EnterpriseModal
      ariaLabel={copy.viewPermissions}
      theme={theme}
      open={open}
      busy={saving}
      onClose={() => void editor.requestClose()}
      className="pm-permission-modal max-w-5xl"
    >
      <div className="pm-permission-layout">
        <div className={`border-b px-3 py-3 sm:px-6 ${workspace.modal} ${workspace.border}`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className={`text-lg font-semibold ${workspace.textPrimary}`}>{copy.viewPermissions}</h2>
              <p className={`mt-1 text-sm ${workspace.textSecondary}`}>{member?.name}</p>
              <p className={`text-xs ${workspace.textSecondary}`}>
                {[member?.email, member?.role].filter(Boolean).join(' · ')}
              </p>
            </div>
            <span
              className={`inline-flex w-fit rounded-md border px-2.5 py-1 text-xs font-semibold ${workspace.surfaceSoft} ${workspace.textSecondary}`}
            >
              {productName || '-'}
            </span>
          </div>
        </div>
        <div className="pm-permission-grid">
          <div className={`border-b px-4 py-4 md:border-b-0 md:border-r ${workspace.border}`}>
            <div className={`mb-3 px-2 text-[11px] font-bold uppercase tracking-[0.16em] ${workspace.textMuted}`}>
              {copy.permissionAreas}
            </div>
            <div className="pm-permission-areas">
              {areas.map(tab => {
                const active = editor.activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-pressed={active}
                    disabled={saving}
                    onClick={() => editor.setActiveTab(tab.id)}
                    className={`min-w-0 rounded-md border px-3 py-3 text-left transition md:min-w-0 ${
                      active
                        ? 'border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-500/60 dark:bg-blue-500/10 dark:text-blue-100'
                        : `${workspace.surfaceSoft} ${workspace.textSecondary}`
                    }`}
                  >
                    <span className="flex flex-wrap items-center justify-between gap-1">
                      <span className="min-w-0 text-sm font-semibold">{tab.title}</span>
                      <span
                        className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${active ? 'bg-blue-500 text-white' : 'bg-tr-surface-hover text-tr-text-secondary'}`}
                      >
                        {loading || failure ? '?' : `${tab.allowed}/${tab.total}`}
                      </span>
                    </span>
                    <span className="mt-1 block text-xs opacity-80">{tab.description}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="min-w-0 space-y-4 px-3 py-4 sm:px-6">
            {loading ? (
              <div
                className={`h-56 animate-pulse rounded-md border ${workspace.surfaceSoft}`}
                role="status"
                aria-label={copy.loading}
              />
            ) : failure ? (
              <RequestErrorNotice source="product" status={failure.status} onRetry={editor.retry} />
            ) : (
              <fieldset disabled={saving} className="min-w-0">
                {editor.activeTab === 'task-management' && <ProductPermissionsPanel permissions={editor.product} />}
                {editor.activeTab === 'gitlab' && (
                  <GitLabPermissionsPanel permissions={editor.gitLab} saving={saving} copy={copy} />
                )}
              </fieldset>
            )}
          </div>
        </div>
        <div className={`pm-permission-footer border-t px-3 py-3 sm:px-6 ${workspace.modal} ${workspace.border}`}>
          {editor.saveError && (
            <p role="alert" className="text-sm text-red-700 dark:text-red-300">
              {editor.saveError}
            </p>
          )}
          {editor.dirty && !loading && !failure && (
            <p role="status" className={`text-xs ${workspace.textSecondary}`}>
              {t(
                editor.product.dirty && editor.gitLab.dirty
                  ? 'adminWave.changedBoth'
                  : editor.product.dirty
                    ? 'adminWave.changedProduct'
                    : 'adminWave.changedGitLab',
              )}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void editor.requestClose()}
              className={`rounded-md px-4 py-2 text-sm font-semibold ${workspace.buttonGhost}`}
            >
              {copy.cancel}
            </button>
            <button
              type="button"
              disabled={loading || saving || !!failure || !editor.dirty}
              onClick={() => void editor.save()}
              className="tr-button-primary rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? copy.loading : copy.save}
            </button>
          </div>
        </div>
      </div>
    </EnterpriseModal>
  );
}
