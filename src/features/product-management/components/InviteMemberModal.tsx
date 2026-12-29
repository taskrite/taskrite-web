import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import type { ProductRoleOption } from '@/config/productRoles';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { translate } from '@/i18n';
import type { MemberInvitation } from '../hooks/useMemberInvitation';
import type { ProductManagementCopy } from '../utils/productManagementCopy';
import { productRoleLabel } from '../utils/productRoleLabel';
import { FormField } from './FormField';

export function InviteMemberModal({
  open,
  invitation,
  productName,
  roleOptions,
  userLimit,
  copy,
}: {
  open: boolean;
  invitation: MemberInvitation;
  productName: string | undefined;
  roleOptions: ProductRoleOption[];
  /** Set when the plan's user quota is used up. */
  userLimit: { used: number; limit: number } | null;
  copy: ProductManagementCopy;
}) {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const { form, error, sending, resending } = invitation;
  return (
    <EnterpriseModal
      ariaLabel={copy.addMember}
      theme={theme}
      open={open}
      busy={sending}
      onClose={invitation.close}
      className="pm-member-modal max-w-lg"
    >
      <div className="flex max-h-[85vh] flex-col">
        <div
          className={`sticky top-0 z-10 flex items-center justify-between border-b px-6 py-4 ${workspace.modal} ${workspace.border}`}
        >
          <div>
            <h2 className={`text-lg font-semibold ${workspace.textPrimary}`}>{copy.addMember}</h2>
            <p className={`mt-1 text-sm ${workspace.textSecondary}`}>{productName}</p>
          </div>
          <button
            type="button"
            aria-label={t('common.close')}
            disabled={sending}
            onClick={invitation.close}
            className={`rounded-full p-2 ${workspace.buttonGhost}`}
          >
            {'\u00d7'}
          </button>
        </div>
        <div className="space-y-5 overflow-y-auto px-6 py-5">
          {userLimit ? (
            <div
              role="status"
              className={`rounded-md border px-3 py-2 text-sm border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200`}
            >
              <strong className="block font-semibold">
                {translate(locale, 'ui.productManagement.userLimitReached', {
                  used: userLimit.used,
                  limit: userLimit.limit,
                })}
              </strong>
              {translate(locale, 'ui.productManagement.userLimitReachedHint')}
            </div>
          ) : null}
          <FormField label={copy.inviteName} theme={theme}>
            <input
              value={form.name}
              onChange={event => invitation.changeForm({ name: event.target.value })}
              placeholder={copy.inviteNamePlaceholder}
              className={`w-full rounded-md border px-3.5 py-3 text-sm outline-none transition ${workspace.input}`}
            />
          </FormField>
          <FormField label={copy.inviteEmail} theme={theme}>
            <input
              type="email"
              value={form.email}
              onChange={event => invitation.changeForm({ email: event.target.value })}
              placeholder={copy.inviteEmailPlaceholder}
              className={`w-full rounded-md border px-3.5 py-3 text-sm outline-none transition ${workspace.input}`}
            />
          </FormField>
          <FormField label={copy.inviteRole} theme={theme}>
            <select
              value={form.role}
              onChange={event => invitation.changeForm({ role: event.target.value })}
              className={`w-full rounded-md border px-3.5 py-3 text-sm outline-none transition ${workspace.input}`}
            >
              <option value="">{copy.inviteRolePlaceholder}</option>
              {roleOptions.map(role => (
                <option key={role.value} value={role.value}>
                  {productRoleLabel(role.label, locale)}
                </option>
              ))}
            </select>
          </FormField>
        </div>
        {error && (
          <p role="alert" className="px-4 pb-3 text-sm text-red-700 dark:text-red-300">
            {error}
          </p>
        )}
        <div
          className={`sticky bottom-0 flex items-center justify-end gap-2 border-t px-6 py-4 ${workspace.modal} ${workspace.border}`}
        >
          <button
            type="button"
            disabled={sending}
            onClick={invitation.close}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${workspace.buttonGhost}`}
          >
            {copy.cancel}
          </button>
          <button
            type="button"
            disabled={sending || resending?.busy}
            onClick={() => void invitation.send()}
            className="tr-button-primary rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {copy.sendInvitation}
          </button>
        </div>
      </div>
    </EnterpriseModal>
  );
}
