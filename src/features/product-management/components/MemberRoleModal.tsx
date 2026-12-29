import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import type { ProductRoleOption } from '@/config/productRoles';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { MemberRoleChange } from '../hooks/useMemberRoleChange';
import type { ProductManagementCopy } from '../utils/productManagementCopy';
import { productRoleLabel } from '../utils/productRoleLabel';
import { FormField } from './FormField';

export function MemberRoleModal({
  open,
  roleChange,
  roleOptions,
  copy,
}: {
  open: boolean;
  roleChange: MemberRoleChange;
  roleOptions: ProductRoleOption[];
  copy: ProductManagementCopy;
}) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const { member, saving } = roleChange;
  return (
    <EnterpriseModal
      ariaLabel={copy.changeRole}
      theme={theme}
      open={open}
      busy={saving}
      onClose={roleChange.close}
      className="pm-member-modal max-w-md"
    >
      <div className="flex flex-col">
        <div className={`border-b px-6 py-4 ${workspace.modal} ${workspace.border}`}>
          <h2 className={`text-lg font-semibold ${workspace.textPrimary}`}>{copy.changeRole}</h2>
          <p className={`mt-1 text-sm ${workspace.textSecondary}`}>{member?.name}</p>
        </div>
        <div className="space-y-4 px-6 py-5">
          <div className={`rounded-md border p-3 ${workspace.surfaceSoft}`}>
            <div className={`text-xs font-semibold uppercase tracking-[0.14em] ${workspace.textMuted}`}>
              {copy.role}
            </div>
            <div className={`mt-1 text-sm font-semibold ${workspace.textPrimary}`}>{member?.role || '-'}</div>
          </div>
          <FormField label={copy.role} theme={theme}>
            <select
              value={roleChange.role}
              onChange={event => roleChange.setRole(event.target.value)}
              className={`w-full rounded-md border px-3.5 py-3 text-sm outline-none transition ${workspace.input}`}
            >
              {roleOptions.map(role => (
                <option key={role.value} value={role.value}>
                  {productRoleLabel(role.label, locale)}
                </option>
              ))}
            </select>
          </FormField>
        </div>
        {roleChange.error && (
          <p role="alert" className="px-4 text-sm text-red-700 dark:text-red-300">
            {roleChange.error}
          </p>
        )}
        <div
          className={`flex items-center justify-end gap-2 border-t px-6 py-4 ${workspace.modal} ${workspace.border}`}
        >
          <button
            type="button"
            disabled={saving}
            onClick={roleChange.close}
            className={`rounded-md px-4 py-2 text-sm font-semibold ${workspace.buttonGhost}`}
          >
            {copy.cancel}
          </button>
          <button
            type="button"
            disabled={saving || !roleChange.role || roleChange.role === member?.role}
            onClick={() => void roleChange.save()}
            className="tr-button-primary rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? copy.loading : copy.save}
          </button>
        </div>
      </div>
    </EnterpriseModal>
  );
}
