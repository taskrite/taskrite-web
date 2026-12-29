import React from 'react';
import { normalizeProductRole, type ProductRoleCatalogItem } from '@/config/productRoles';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import type { useAsyncScope } from '@/hooks/useAsyncScope';
import { ensureApiSuccess, getApiErrorMessage } from '@/lib/api/apiErrors';
import { updateProductTeamMemberRoleResponse } from '../api/productManagementApi';
import type { Product, TeamMember } from '../types';

/** Dialog that gives a team member another product role. */
export function useMemberRoleChange({
  product,
  canEditMember,
  productRoles,
  scope,
  mutationLock,
  onOpen,
  restoreFocus,
  fetchTeam,
}: {
  product: Product | null;
  canEditMember: (member: TeamMember) => boolean;
  productRoles: ProductRoleCatalogItem[];
  scope: ReturnType<typeof useAsyncScope>;
  mutationLock: React.RefObject<boolean>;
  onOpen: () => void;
  restoreFocus: () => void;
  fetchTeam: (product: Product, options?: { background?: boolean }) => Promise<void>;
}) {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const [member, setMember] = React.useState<TeamMember | null>(null);
  const [role, setRole] = React.useState('');
  const [error, setError] = React.useState('');
  const [saving, setSaving] = React.useState(false);

  React.useLayoutEffect(() => {
    setMember(null);
    setSaving(false);
    setError('');
  }, [scope.key]);

  const closeDialog = () => {
    setMember(null);
    setRole('');
    restoreFocus();
  };

  return {
    member,
    role,
    setRole,
    error,
    saving,
    open: (target: TeamMember) => {
      onOpen();
      setMember(target);
      setError('');
      setRole(normalizeProductRole(target.role, productRoles));
    },
    close: () => {
      if (!mutationLock.current) closeDialog();
    },
    save: async () => {
      if (!product || !member || !role || !canEditMember(member) || mutationLock.current) return;
      const isCurrent = scope.capture();
      mutationLock.current = true;
      setError('');
      try {
        setSaving(true);
        const response = await updateProductTeamMemberRoleResponse(product.id, member.userId, role);
        await ensureApiSuccess(response, 'product.manage');
        addNotification(locale === 'tr' ? 'Rol güncellendi' : 'Role updated', 'success');
        closeDialog();
        await fetchTeam(product, { background: true });
      } catch (requestError) {
        if (isCurrent()) setError(getApiErrorMessage(requestError, { locale, operation: 'product.manage' }));
      } finally {
        if (isCurrent()) {
          mutationLock.current = false;
          setSaving(false);
        }
      }
    },
  };
}

export type MemberRoleChange = ReturnType<typeof useMemberRoleChange>;
