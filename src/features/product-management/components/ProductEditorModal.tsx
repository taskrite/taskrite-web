import AuthenticatedImage from '@/components/ui/AuthenticatedImage';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { isSaaSDeployment } from '@/config/deployment';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { ProductEditor } from '../hooks/useProductEditor';
import type { ProductManagementCopy } from '../utils/productManagementCopy';
import { productRoleLabel } from '../utils/productRoleLabel';
import { FormField } from './FormField';

/** Dialog to create a product or edit the one in `editor.editingProduct`. */
export function ProductEditorModal({ editor, copy }: { editor: ProductEditor; copy: ProductManagementCopy }) {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const { currentAccountName } = useProduct();
  const workspace = getWorkspaceStyles(theme);
  const { form, saving, editingProduct, managerOptions } = editor;
  const active = form.status === 'active';
  return (
    <EnterpriseModal
      ariaLabel={editingProduct ? copy.editProductTitle : copy.createProductTitle}
      theme={theme}
      open={editor.open}
      busy={saving}
      onClose={editor.dismiss.requestClose}
      className="max-w-xl"
    >
      <div className="flex max-h-[85vh] flex-col">
        <div
          className={`sticky top-0 z-10 flex items-center justify-between border-b px-6 py-4 ${workspace.modal} ${workspace.border}`}
        >
          <div>
            <h2 className={`text-lg font-semibold ${workspace.textPrimary}`}>
              {editingProduct ? copy.editProductTitle : copy.createProductTitle}
            </h2>
            {isSaaSDeployment && currentAccountName && (
              <p className={`mt-1 text-xs font-medium ${workspace.textSecondary}`}>
                {locale === 'tr' ? 'Çalışma alanı' : 'Workspace'}: {currentAccountName}
              </p>
            )}
            <p className={`mt-1 text-sm ${workspace.textSecondary}`}>
              {editingProduct ? copy.settingsSubtitle : copy.createProductSubtitle}
            </p>
          </div>
          <button
            type="button"
            aria-label={t('common.close')}
            disabled={saving}
            onClick={editor.dismiss.requestClose}
            className={`rounded-full p-2 ${workspace.buttonGhost}`}
          >
            {'\u00d7'}
          </button>
        </div>
        <div className="space-y-5 overflow-y-auto px-6 py-5">
          <FormField label={copy.productName} theme={theme} required>
            <input
              value={form.name}
              onChange={event => editor.changeForm({ name: event.target.value })}
              placeholder={copy.productNamePlaceholder}
              className={`w-full rounded-md border px-3.5 py-3 text-sm outline-none transition ${workspace.input}`}
            />
          </FormField>
          <FormField label={locale === 'tr' ? 'Ürün görseli' : 'Product image'} theme={theme}>
            <div className={`flex items-center gap-4 rounded-md border px-3.5 py-3 ${workspace.surfaceSoft}`}>
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md text-sm font-bold ${
                  form.productImageUrl
                    ? 'bg-transparent'
                    : 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-200'
                }`}
              >
                {form.productImageUrl ? (
                  <AuthenticatedImage
                    src={form.productImageUrl}
                    alt={form.name || 'Product'}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  (form.name || 'T').trim().charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1">
                <input
                  type="file"
                  accept="image/*"
                  onChange={editor.changeImage}
                  className={`block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:px-3 file:py-2 file:text-sm file:font-semibold text-slate-600 file:bg-slate-100 file:text-slate-800 hover:file:bg-slate-200 dark:text-slate-300 dark:file:bg-slate-800 dark:file:text-slate-100 dark:hover:file:bg-slate-700`}
                />
                <div className={`mt-1 text-xs ${workspace.textSecondary}`}>
                  {locale === 'tr' ? 'PNG/JPG önerilir. Maksimum 1 MB.' : 'PNG/JPG recommended. Maximum 1 MB.'}
                </div>
              </div>
              {form.productImageUrl ? (
                <button
                  type="button"
                  onClick={() => editor.changeForm({ productImageUrl: '' })}
                  className={`rounded-md px-3 py-2 text-xs font-semibold ${workspace.buttonGhost}`}
                >
                  {locale === 'tr' ? 'Kaldır' : 'Remove'}
                </button>
              ) : null}
            </div>
          </FormField>
          <FormField label={copy.manager} theme={theme} required>
            <select
              value={form.manager_user_id}
              onChange={event => {
                const selectedId = parseInt(event.target.value, 10);
                const selectedManager = managerOptions.find(member => member.userId === selectedId);
                editor.changeForm({ manager_user_id: selectedId, manager: selectedManager?.name || '' });
              }}
              className={`w-full rounded-md border px-3.5 py-3 text-sm outline-none transition ${workspace.input}`}
            >
              <option value="">{copy.managerPlaceholder}</option>
              {managerOptions.map(member => (
                <option key={member.userId} value={member.userId}>
                  {member.name} - {productRoleLabel(member.role, locale)}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label={copy.description} theme={theme}>
            <textarea
              value={form.description}
              onChange={event => editor.changeForm({ description: event.target.value })}
              rows={4}
              placeholder={copy.descriptionPlaceholder}
              className={`w-full rounded-md border px-3.5 py-3 text-sm outline-none transition ${workspace.input}`}
            />
          </FormField>
          <div>
            <div className={`mb-2 text-[11px] font-semibold uppercase tracking-[0.16em] ${workspace.textMuted}`}>
              {copy.status}
            </div>
            <label
              className={`flex min-h-[52px] items-center justify-between rounded-md border px-4 py-3 ${workspace.surfaceSoft}`}
            >
              <span className={`text-sm font-medium ${workspace.textPrimary}`}>
                {active ? copy.active : copy.inactive}
              </span>
              <button
                type="button"
                aria-label={copy.status}
                aria-pressed={active}
                onClick={() => editor.changeForm({ status: active ? 'inactive' : 'active' })}
                className={`relative h-7 w-12 rounded-full transition ${active ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'}`}
              >
                <span
                  className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition ${active ? 'left-6' : 'left-1'}`}
                />
              </button>
            </label>
            <p className="mt-1 text-xs">
              {locale === 'tr'
                ? 'Bu ayar ürünün katalogda görünen durumunu değiştirir.'
                : 'This changes the product status shown in the catalog.'}
            </p>
          </div>
          {editor.error && (
            <p role="alert" className="break-words text-sm">
              {editor.error}
            </p>
          )}
        </div>
        <div
          className={`sticky bottom-0 flex items-center justify-end gap-2 border-t px-6 py-4 ${workspace.modal} ${workspace.border}`}
        >
          <button
            type="button"
            disabled={saving}
            onClick={editor.dismiss.requestClose}
            className={`rounded-md px-4 py-2 text-sm font-semibold ${workspace.buttonGhost}`}
          >
            {copy.cancel}
          </button>
          <EnterpriseButton
            theme={theme}
            variant="primary"
            busy={saving}
            disabled={!form.name.trim() || !form.manager_user_id || !editor.changed}
            onClick={() => void editor.save()}
          >
            {editingProduct ? copy.update : copy.createProductButton}
          </EnterpriseButton>
        </div>
      </div>
    </EnterpriseModal>
  );
}
