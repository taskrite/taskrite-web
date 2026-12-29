import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import type { useAsyncScope } from '@/hooks/useAsyncScope';
import { translate } from '@/i18n';
import { ensureApiSuccess, getApiErrorMessage } from '@/lib/api/apiErrors';
import { cancelInvitationResponse, removeProductTeamMemberResponse } from '../api/productManagementApi';
import type { Product, TeamInvitation, TeamMember } from '../types';
import type { ProductManagementCopy } from '../utils/productManagementCopy';

/** What a confirmation dialog asks about. It is only valid for the product it was opened on. */
type ConfirmationTarget = { id: number; name: string; productId: number };

const isTargetOf = (target: ConfirmationTarget | null, product: Product | null, canManage: boolean) =>
  !!target && target.productId === product?.id && canManage;

/** Removing a member: the first step asks, `confirm` sends the request. */
export function useMemberRemoval({
  product,
  canManage,
  teamMembers,
  scope,
  copy,
  fetchTeam,
  refreshDirectory,
}: {
  product: Product | null;
  canManage: boolean;
  teamMembers: TeamMember[];
  scope: ReturnType<typeof useAsyncScope>;
  copy: ProductManagementCopy;
  fetchTeam: (product: Product, options?: { background?: boolean }) => Promise<void>;
  refreshDirectory: () => Promise<void>;
}) {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const [target, setTarget] = React.useState<ConfirmationTarget | null>(null);
  const productId = product?.id;

  React.useEffect(() => {
    setTarget(null);
  }, [productId, canManage]);

  const removeMember = async (memberId: number) => {
    const member = teamMembers.find(item => item.id === memberId);
    if (!member || !product || !canManage) return;
    const isCurrent = scope.capture();
    try {
      const response = await removeProductTeamMemberResponse(product.id, member.userId);
      await ensureApiSuccess(response, 'product.manage');
      if (!isCurrent()) return;
      addNotification(copy.memberRemoved, 'success');
      await fetchTeam(product, { background: true });
      await refreshDirectory();
    } catch (error) {
      if (!isCurrent()) return;
      addNotification(getApiErrorMessage(error, { locale, operation: 'product.manage' }), 'error');
      throw new Error('Member removal failed');
    }
  };

  return {
    open: isTargetOf(target, product, canManage),
    objectName: target?.name,
    request: (member: TeamMember) => {
      if (!product || !canManage) return;
      setTarget({ id: member.id, name: member.name, productId: product.id });
    },
    cancel: () => setTarget(null),
    confirm: async () => {
      if (!target || !isTargetOf(target, product, canManage)) throw new Error('Scope changed');
      await removeMember(target.id);
    },
  };
}

/** Revoking a pending invitation: the first step asks, `confirm` sends the request. */
export function useInvitationRevocation({
  product,
  canManage,
  fetchInvitations,
  refreshBilling,
}: {
  product: Product | null;
  canManage: boolean;
  fetchInvitations: (product: Product) => Promise<void>;
  refreshBilling: () => Promise<void>;
}) {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const [target, setTarget] = React.useState<ConfirmationTarget | null>(null);

  return {
    open: isTargetOf(target, product, canManage),
    objectName: target?.name,
    request: (invitation: TeamInvitation) => {
      if (!product) return;
      setTarget({
        id: invitation.id,
        name: invitation.invitedUserName || invitation.invitedUserEmail,
        productId: product.id,
      });
    },
    cancel: () => setTarget(null),
    confirm: async () => {
      if (!target || !product || !isTargetOf(target, product, canManage)) throw new Error('Scope changed');
      await ensureApiSuccess(await cancelInvitationResponse(target.id), 'product.manage');
      setTarget(null);
      addNotification(translate(locale, 'ui.productManagement.invitationRevoked'), 'success');
      await fetchInvitations(product);
      await refreshBilling();
    },
  };
}
