import { EnterpriseMetaPill, EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { emailDeliveryMessage } from '@/features/auth/utils/emailDeliveryMessage';
import { translate } from '@/i18n';
import type { MemberInvitation } from '../hooks/useMemberInvitation';
import type { TeamInvitation } from '../types';
import type { ProductManagementCopy } from '../utils/productManagementCopy';
import { productRoleLabel } from '../utils/productRoleLabel';
import { ProductIcon } from './ProductIcon';
import { AvatarBadge, EmptyStateCard, formatDate, rolePillClass, SectionIntro } from './ProductManagementUi';
import { ProductPanel } from './ProductWorkspace';

const HISTORY_LIMIT = 50;

function PendingInvitationRow({
  invitation,
  resending,
  disabled,
  onResend,
  onRevoke,
  copy,
}: {
  invitation: TeamInvitation;
  /** Progress of sending this invitation again. */
  resending: MemberInvitation['resending'];
  disabled: boolean;
  onResend: (invitation: TeamInvitation) => void;
  onRevoke: (invitation: TeamInvitation) => void;
  copy: ProductManagementCopy;
}) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={`pm-integration-panel rounded-md border p-4 ${workspace.surfaceSoft}`}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <AvatarBadge theme={theme} value={invitation.invitedUserName || invitation.invitedUserEmail} tone="amber" />
          <div className="min-w-0">
            <div className={`pm-member-name text-sm font-semibold ${workspace.textPrimary}`}>
              {invitation.invitedUserName || invitation.invitedUserEmail}
            </div>
            <div className={`pm-member-email mt-1 text-xs ${workspace.textSecondary}`}>
              {invitation.invitedUserEmail}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${rolePillClass(invitation.roleName, theme)}`}
          >
            {productRoleLabel(invitation.roleName, locale)}
          </span>
          <EnterpriseStatusBadge theme={theme} tone="warning">
            {copy.pending}
          </EnterpriseStatusBadge>
          <span className={`text-xs ${workspace.textSecondary}`}>
            {emailDeliveryMessage('invitation', invitation.deliveryStatus, locale).message}
          </span>
          <button
            type="button"
            className={`rounded-full px-3 py-1 text-xs font-semibold ${workspace.buttonGhost}`}
            disabled={disabled}
            onClick={() => onResend(invitation)}
          >
            {resending?.busy
              ? locale === 'tr'
                ? 'Gönderiliyor…'
                : 'Resending…'
              : locale === 'tr'
                ? 'Yeniden gönder'
                : 'Resend'}
          </button>
          <button
            type="button"
            className={`rounded-full px-3 py-1 text-xs font-semibold text-red-600 dark:text-red-300 ${workspace.buttonGhost}`}
            disabled={disabled}
            onClick={() => onRevoke(invitation)}
          >
            {translate(locale, 'ui.productManagement.revokeInvitation')}
          </button>
          {resending?.error && (
            <span role="alert" className="w-full break-words text-xs">
              {resending.error}
            </span>
          )}
          <EnterpriseMetaPill theme={theme}>{`${copy.invitedBy}: ${invitation.invitedBy || '-'}`}</EnterpriseMetaPill>
          <EnterpriseMetaPill
            theme={theme}
          >{`${copy.invitedDate}: ${formatDate(invitation.invitedDate, locale)}`}</EnterpriseMetaPill>
        </div>
      </div>
    </div>
  );
}

function InvitationHistory({ history, copy }: { history: TeamInvitation[]; copy: ProductManagementCopy }) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const resultLabel = (invitation: TeamInvitation) => {
    if (Number(invitation.status) === 1) return copy.accepted;
    if (Number(invitation.status) === 2) return copy.rejected;
    return locale === 'tr' ? 'Kapandı' : 'Closed';
  };
  return (
    <ProductPanel title={locale === 'tr' ? 'Davet geçmişi' : 'Invitation history'} icon="invitations">
      <ul className="space-y-2">
        {history.slice(0, HISTORY_LIMIT).map(invitation => (
          <li key={invitation.id} className="flex flex-wrap items-center gap-2">
            <span className="pm-member-email">{invitation.invitedUserEmail}</span>
            <EnterpriseStatusBadge theme={theme} tone={Number(invitation.status) === 1 ? 'success' : 'neutral'}>
              {resultLabel(invitation)}
            </EnterpriseStatusBadge>
            {invitation.responseDate && (
              <EnterpriseMetaPill theme={theme}>{formatDate(invitation.responseDate, locale)}</EnterpriseMetaPill>
            )}
          </li>
        ))}
      </ul>
      {history.length > HISTORY_LIMIT && (
        <p className="pm-panel-note">
          {locale === 'tr' ? 'En güncel 50 sonuç gösteriliyor.' : 'Showing the 50 most recent results.'}
        </p>
      )}
    </ProductPanel>
  );
}

/** Invitations tab of the product manager: open invitations and the answered ones. */
export function ProductInvitationsPanel({
  pending,
  history,
  sending,
  resending,
  onInvite,
  onResend,
  onRevoke,
  copy,
}: {
  pending: TeamInvitation[];
  history: TeamInvitation[];
  sending: boolean;
  resending: MemberInvitation['resending'];
  onInvite: () => void;
  onResend: (invitation: TeamInvitation) => void;
  onRevoke: (invitation: TeamInvitation) => void;
  copy: ProductManagementCopy;
}) {
  const { theme } = useTheme();
  return (
    <div className="space-y-4">
      <div className="pm-subsection-heading">
        <SectionIntro title={copy.invitations} subtitle={copy.invitationsSubtitle} theme={theme} />
        <button type="button" className="pm-button pm-button-primary" onClick={onInvite}>
          <ProductIcon name="plus" />
          {copy.addMember}
        </button>
      </div>
      {pending.length === 0 ? (
        <EmptyStateCard theme={theme} title={copy.invitesEmpty} description={copy.invitationsSubtitle} />
      ) : (
        <div className="space-y-3">
          {pending.map(invitation => (
            <PendingInvitationRow
              key={invitation.id}
              invitation={invitation}
              resending={resending?.id === invitation.id ? resending : null}
              disabled={sending || Boolean(resending?.busy)}
              onResend={onResend}
              onRevoke={onRevoke}
              copy={copy}
            />
          ))}
        </div>
      )}
      {history.length > 0 && <InvitationHistory history={history} copy={copy} />}
    </div>
  );
}
