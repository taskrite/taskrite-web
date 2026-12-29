import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { emailDeliveryMessage } from '@/features/auth/utils/emailDeliveryMessage';
import type { useAsyncScope } from '@/hooks/useAsyncScope';
import { ensureApiSuccess, getApiErrorMessage } from '@/lib/api/apiErrors';
import { createInvitationResponse } from '../api/productManagementApi';
import type { Product, TeamInvitation } from '../types';
import type { ProductManagementCopy } from '../utils/productManagementCopy';

export type InvitationForm = { name: string; email: string; role: string };

const EMPTY_FORM: InvitationForm = { name: '', email: '', role: '' };

/** Invites a person to the opened product, or sends a pending invitation again. */
export function useMemberInvitation({
  product,
  canManage,
  scope,
  mutationLock,
  copy,
  fetchInvitations,
  refreshBilling,
}: {
  product: Product | null;
  canManage: boolean;
  scope: ReturnType<typeof useAsyncScope>;
  mutationLock: React.RefObject<boolean>;
  copy: ProductManagementCopy;
  fetchInvitations: (product: Product) => Promise<void>;
  refreshBilling: () => Promise<void>;
}) {
  const { locale } = useI18n();
  const { user } = useAuth();
  const { addNotification } = useNotification();
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState(EMPTY_FORM);
  const [error, setError] = React.useState('');
  const [sending, setSending] = React.useState(false);
  const [resending, setResending] = React.useState<{ id: number; busy: boolean; error?: string } | null>(null);

  React.useLayoutEffect(() => {
    setOpen(false);
    setError('');
    setForm(EMPTY_FORM);
    setSending(false);
    setResending(null);
  }, [scope.key]);

  /** Runs one invitation request; the callbacks say where its progress and result are shown. */
  const submit = async (
    invitee: InvitationForm,
    display: { start: () => void; success: () => void; failure: (message: string) => void },
  ) => {
    if (!invitee.email || !invitee.role || !product || !user) {
      addNotification(copy.fillAllFields, 'warning');
      return;
    }
    if (!canManage || mutationLock.current) return;
    const isCurrent = scope.capture();
    mutationLock.current = true;
    display.start();
    setError('');
    try {
      const response = await createInvitationResponse({
        product_id: product.id,
        invited_email: invitee.email,
        invited_user_name: invitee.name || '',
        role_name: invitee.role,
      });
      await ensureApiSuccess(response, 'product.manage');
      const data = await response.json().catch(() => ({}));
      if (!isCurrent()) return;
      const delivery = emailDeliveryMessage('invitation', data.deliveryStatus, locale);
      addNotification(delivery.message, delivery.tone);
      display.success();
      await fetchInvitations(product);
      await refreshBilling();
    } catch (requestError) {
      if (isCurrent()) display.failure(getApiErrorMessage(requestError, { locale, operation: 'product.manage' }));
    } finally {
      if (isCurrent()) {
        mutationLock.current = false;
        setSending(false);
      }
    }
  };

  return {
    open,
    show: () => setOpen(true),
    close: () => {
      setOpen(false);
      setError('');
    },
    form,
    changeForm: (changes: Partial<InvitationForm>) => setForm(previous => ({ ...previous, ...changes })),
    error,
    sending,
    resending,
    send: () =>
      submit(form, {
        start: () => setSending(true),
        success: () => {
          setOpen(false);
          setForm(EMPTY_FORM);
        },
        failure: setError,
      }),
    resend: (invitation: TeamInvitation) =>
      submit(
        {
          email: invitation.invitedUserEmail,
          name: invitation.invitedUserName,
          role: invitation.roleName,
        },
        {
          start: () => setResending({ id: invitation.id, busy: true }),
          success: () => setResending({ id: invitation.id, busy: false }),
          failure: message => setResending({ id: invitation.id, busy: false, error: message }),
        },
      ),
  };
}

export type MemberInvitation = ReturnType<typeof useMemberInvitation>;
