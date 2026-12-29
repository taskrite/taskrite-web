import React from 'react';
import clsx from 'clsx';
import { useParams } from 'react-router-dom';
import ShieldOutlinedIcon from '@/components/icons/material/ShieldOutlined';
import ForumOutlinedIcon from '@/components/icons/material/ForumOutlined';
import { useTheme } from '@/context/ThemeContext';
import { useI18n } from '@/context/LanguageContext';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import {
  createCustomerPortalTicket,
  deletePortalAttachment,
  downloadPortalAttachment,
  reopenCustomerPortalTicket,
  resolveCustomerPortalTicket,
  uploadPortalAttachment,
} from '../api/customerPortal';
import { saveBlob } from '@/lib/files/saveBlob';
import { AttachmentRequestError } from '../api/ticketResponse';
import { CreateRequestModal, type NewPortalRequest } from '../components/portal/CreateRequestModal';
import { PortalConversation } from '../components/portal/PortalConversation';
import { PortalHeader } from '../components/portal/PortalHeader';
import { PortalOverview } from '../components/portal/PortalOverview';
import { PortalReply } from '../components/portal/PortalReply';
import { PortalLoading, PortalUnavailable } from '../components/portal/PortalStatusScreens';
import { PortalTicketHeader } from '../components/portal/PortalTicketHeader';
import { PortalTicketList } from '../components/portal/PortalTicketList';
import { PortalToast } from '../components/portal/PortalToast';
import { usePortalReply } from '../hooks/usePortalReply';
import { usePortalPolling, usePortalSession } from '../hooks/usePortalSession';
import { usePortalToast } from '../hooks/usePortalToast';
import type { CustomerTicketAttachment } from '../types';
import { attachmentErrorText, attachmentText } from '../utils/attachmentRules';
import { portalText } from '../utils/deskModel';
import { countTickets, type PortalTicketFilter } from '../utils/portalTickets';

/**
 * One portal view per access key. Keying on the credential remounts the view when the link changes in the same
 * tab, so tickets, drafts, selection and any late response of the previous link can never reach the new one.
 */
const CustomerTicketPortal: React.FC = () => {
  const { accessKey = '' } = useParams();
  return <CustomerTicketPortalView key={accessKey} portalKey={accessKey} />;
};

const CustomerTicketPortalView: React.FC<{ portalKey: string }> = ({ portalKey: accessKey }) => {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => portalText(locale, key, params);

  const [mobileDetail, setMobileDetail] = React.useState(false);
  const [filter, setFilter] = React.useState<PortalTicketFilter>('all');
  const [search, setSearch] = React.useState('');
  const [statusBusy, setStatusBusy] = React.useState(false);
  const [confirmResolve, setConfirmResolve] = React.useState(false);
  const [createOpen, setCreateOpen] = React.useState(false);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  const { toast, showToast } = usePortalToast();
  const portal = usePortalSession(accessKey, locale, showToast);
  const { customer, tickets, selected, selectedId, setSelectedId, attachmentPolicy, replaceTicket } = portal;
  const counts = React.useMemo(() => countTickets(tickets), [tickets]);

  const requestErrorText = (error: unknown) =>
    getApiErrorMessage(error, { locale, operation: 'report.manage' }) || t('actionFailed');
  const showSendError = (error: unknown) =>
    showToast(
      'error',
      error instanceof AttachmentRequestError
        ? attachmentErrorText(locale, error, attachmentPolicy)
        : requestErrorText(error),
    );

  const reply = usePortalReply({
    accessKey,
    locale,
    policy: attachmentPolicy,
    ticketKey: selected?.key,
    selectedId,
    onSent: ticket => {
      replaceTicket(ticket);
      showToast('success', t('messageSent'));
    },
    onError: showSendError,
  });
  usePortalPolling(portal.load, reply.sending);

  React.useLayoutEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [selectedId, selected?.messages.length, mobileDetail]);

  const downloadAttachment = async (attachment: CustomerTicketAttachment) => {
    try {
      saveBlob(await downloadPortalAttachment(accessKey, attachment.key), attachment.name);
    } catch {
      showToast('error', attachmentText(locale, 'downloadFailed'));
    }
  };

  // A failure is left to the confirmation dialog, which stays open and shows it.
  const resolve = async () => {
    if (!selected) return;
    setStatusBusy(true);
    try {
      replaceTicket(await resolveCustomerPortalTicket(accessKey, selected.key));
      showToast('success', t('resolvedDone'));
    } finally {
      setStatusBusy(false);
    }
  };

  const reopen = async () => {
    if (!selected) return;
    setStatusBusy(true);
    try {
      replaceTicket(await reopenCustomerPortalTicket(accessKey, selected.key));
      showToast('success', t('reopenedDone'));
    } catch (error) {
      showToast('error', requestErrorText(error));
    } finally {
      setStatusBusy(false);
    }
  };

  const select = (ticketKey: string) => {
    setSelectedId(ticketKey);
    setMobileDetail(true);
  };

  const create = async (request: NewPortalRequest) => {
    const created = await createCustomerPortalTicket(accessKey, request);
    replaceTicket(created);
    select(created.key);
    setFilter('all');
    showToast('success', t('created'));
  };

  if (portal.loading && !portal.hasLoaded) return <PortalLoading theme={theme} locale={locale} />;
  if (!customer)
    return (
      <PortalUnavailable theme={theme} locale={locale} error={portal.loadError} onRetry={() => void portal.load()} />
    );

  return (
    <div className={clsx('min-h-screen', workspace.pageBg)}>
      <PortalHeader theme={theme} companyName={customer.companyName} onCreate={() => setCreateOpen(true)} />

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 sm:py-6">
        <PortalOverview
          theme={theme}
          locale={locale}
          contactName={customer.contactName}
          counts={counts}
          hiddenOnMobile={mobileDetail}
        />

        <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
          <PortalTicketList
            theme={theme}
            locale={locale}
            tickets={tickets}
            counts={counts}
            selectedId={selectedId}
            filter={filter}
            search={search}
            hiddenOnMobile={mobileDetail}
            onFilter={setFilter}
            onSearch={setSearch}
            onSelect={select}
            onCreate={() => setCreateOpen(true)}
          />

          <section
            className={clsx(
              'flex min-h-[560px] flex-col overflow-hidden rounded-2xl border lg:max-h-[calc(100vh-14rem)]',
              workspace.surface,
              !mobileDetail && 'hidden lg:flex',
            )}
          >
            {selected ? (
              <>
                <PortalTicketHeader
                  theme={theme}
                  locale={locale}
                  ticket={selected}
                  onBack={() => setMobileDetail(false)}
                />
                <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
                  <PortalConversation
                    theme={theme}
                    locale={locale}
                    messages={selected.messages}
                    onDownload={downloadAttachment}
                  />
                </div>
                <PortalReply
                  theme={theme}
                  locale={locale}
                  status={selected.status}
                  policy={attachmentPolicy}
                  reply={reply}
                  statusBusy={statusBusy}
                  onResolve={() => setConfirmResolve(true)}
                  onReopen={reopen}
                />
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-16 text-center">
                <div className={clsx('flex h-12 w-12 items-center justify-center rounded-xl border', workspace.badge)}>
                  <ForumOutlinedIcon />
                </div>
                <p className={clsx('mt-4 text-sm font-semibold', workspace.textPrimary)}>
                  {tickets.length ? t('selectTitle') : t('emptyTitle')}
                </p>
                <p className={clsx('mt-1.5 max-w-sm text-[13px] leading-5', workspace.textSecondary)}>
                  {tickets.length ? t('selectHint') : t('emptyHint')}
                </p>
              </div>
            )}
          </section>
        </div>

        <p className={clsx('mt-6 flex items-center justify-center gap-1.5 text-center text-xs', workspace.textMuted)}>
          <ShieldOutlinedIcon aria-hidden="true" sx={{ fontSize: 14 }} />
          {t('footer')}
        </p>
      </main>

      <PortalToast toast={toast} />

      <ConfirmationDialog
        open={confirmResolve}
        theme={theme}
        title={t('resolveConfirmTitle')}
        description={t('resolveConfirmBody')}
        objectName={selected ? [selected.reference, selected.subject].filter(Boolean).join(' ') : undefined}
        confirmLabel={t('resolveConfirm')}
        destructive={false}
        onCancel={() => setConfirmResolve(false)}
        onConfirm={resolve}
      />

      <CreateRequestModal
        theme={theme}
        locale={locale}
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        attachmentPolicy={attachmentPolicy}
        uploadFile={file => uploadPortalAttachment(accessKey, file)}
        removeFile={key => deletePortalAttachment(accessKey, key)}
        onCreate={create}
        onError={showSendError}
      />
    </div>
  );
};

export default CustomerTicketPortal;
