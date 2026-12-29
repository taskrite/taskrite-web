import React from 'react';
import { useNavigate } from 'react-router-dom';
import EnterpriseState from '@/components/feedback/EnterpriseState';
import AddOutlinedIcon from '@/components/icons/material/AddOutlined';
import { PageHeader } from '@/components/layout/EnterpriseShell';
import { useAppDialog } from '@/context/AppDialogContext';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { findBillingFeature, useBillingOverview } from '@/features/billing/hooks/useBillingOverview';
import { useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import { formatBusinessDateTime } from '@/lib/format/businessTime';
import { useDirectoryScrollMemory } from '../hooks/useDirectoryScrollMemory';
import { useNewTicketIntent } from '../hooks/useNewTicketIntent';
import { useQueuePagination } from '../hooks/useQueuePagination';
import { useSupportTeam } from '../hooks/useSupportTeam';
import { useSupportTicketNavigation } from '../hooks/useSupportTicketNavigation';
import { useSupportTicketQueue } from '../hooks/useSupportTicketQueue';
import { useSupportTicketRealtime } from '../hooks/useSupportTicketRealtime';
import { useTicketCreation } from '../hooks/useTicketCreation';
import { useTicketLoader } from '../hooks/useTicketLoader';
import type { TicketSla } from '../types';
import { ticketAttachmentMaxBytes } from '../utils/createTicketWithAttachments';
import { rememberQueueOrder, shouldHoldRealtimeChange } from '../utils/supportQueueOrder';
import { getSlaLabel, getSlaTone } from '../utils/ticketDisplay';
import { buildPriorityInfo, buildStatusInfo, nativeSelectStyles, supportModalStyles } from '../utils/ticketStyles';
import NewTicketModal from './dialogs/NewTicketModal';
import SupportTicketExportMenu from './queue/SupportTicketExportMenu';
import SupportTicketKpis from './queue/SupportTicketKpis';
import SupportTicketQueuePanel from './queue/SupportTicketQueuePanel';
import SupportTicketQuickPreview from './queue/SupportTicketQuickPreview';
import SupportWorkspaceFrame from './SupportWorkspaceFrame';

/** Realtime events this soon after the user's own create are their own ticket: refresh instead of announcing. */
const OWN_CREATE_GRACE_MS = 15_000;

/** The ticket list: queue filters, key figures, quick preview, export and the "new ticket" dialog. */
export default function SupportTicketDirectoryView() {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  const { currentProductId, currentProduct } = useProduct();
  const { user } = useAuth();
  const authorized = useWorkspaceExperience().authorizationStatus === 'authorized';
  const dialog = useAppDialog(currentProductId);
  const scope = useWorkspaceAsyncScope();
  const { overview: billingOverview } = useBillingOverview({ entitlementsOnly: true });
  const maxFileBytes = ticketAttachmentMaxBytes(findBillingFeature(billingOverview, 'MaxUploadFileMb'));
  const maxFileMb = Math.floor(maxFileBytes / (1024 * 1024));

  const team = useSupportTeam(currentProductId, user?.userId);
  const { departmentId: userDepartmentId, departmentName: userDepartmentName } = team.userDepartment;

  const navigation = useSupportTicketNavigation(currentProductId);
  const { listQuery, queuePage, setQueuePage } = navigation;
  const queue = useSupportTicketQueue(currentProductId, scope, navigation, team.getDepartmentNameById);
  const { tickets, loading, error, fetchTickets, totalCount, totalCountKnown } = queue;
  const settled = !loading && !error;
  const listScope = `${user?.userId}:${currentProductId}`;
  const { rootRef, rememberPosition } = useDirectoryScrollMemory(listScope, listQuery, loading);

  const creation = useTicketCreation({
    productId: currentProductId,
    scope,
    authorized,
    userDepartmentId,
    maxFileBytes,
    maxFileMb,
    dialog,
    reloadQueue: fetchTickets,
  });
  useNewTicketIntent({
    productId: currentProductId,
    authorized,
    queueLoading: loading,
    onOpen: creation.open,
  });

  React.useEffect(() => {
    if (!settled) return;
    rememberQueueOrder(
      listScope,
      listQuery,
      tickets.map(ticket => ticket.id),
    );
  }, [settled, tickets, listScope, listQuery]);
  const { totalPages, canGoNext } = useQueuePagination({
    page: queuePage,
    setPage: setQueuePage,
    rowCount: tickets.length,
    totalCount,
    totalCountKnown,
    settled,
  });

  const [previewId, setPreviewId] = React.useState<number | null>(null);
  const [previewRevision, setPreviewRevision] = React.useState(0);
  const loadTicket = useTicketLoader(currentProductId, team);

  useSupportTicketRealtime(currentProductId, {
    onChange: ({ action, ticketId }) => {
      const holdBack = shouldHoldRealtimeChange({
        isDetail: false,
        action,
        ticketId,
        visibleIds: tickets.map(ticket => ticket.id),
        msSinceOwnCreate: Date.now() - creation.lastSubmitAt.current,
        graceMs: OWN_CREATE_GRACE_MS,
      });
      if (holdBack) queue.holdChange(ticketId);
      else void fetchTickets();

      if (previewId && (!ticketId || previewId === ticketId)) setPreviewRevision(revision => revision + 1);
    },
    onResync: () => void fetchTickets(),
  });

  const openCreatedTicket = () => {
    const { ticketId } = creation.session;
    if (!ticketId) return;
    const href = navigation.detailHref(ticketId);
    creation.closeAndReset();
    navigate(href + (href.includes('?') ? '&' : '?') + 'tab=attachments');
  };

  const workspaceStyles = getWorkspaceStyles(theme);
  const statusInfo = buildStatusInfo(t);
  const priorityInfo = buildPriorityInfo(t);
  const slaLabel = (sla?: TicketSla | null) => getSlaLabel(sla, locale);

  return (
    <>
      <SupportWorkspaceFrame pageBackground={workspaceStyles.pageBg} scrollRef={rootRef}>
        <div className="space-y-4">
          <PageHeader
            theme={theme}
            flush
            title={t('supportTickets.title')}
            description={
              t('supportTickets.subtitle') ||
              'Track service demand, route departmental work and resolve requests from a single operational workspace.'
            }
            breadcrumb={[currentProduct || t('enterpriseUi.workspace'), t('supportTickets.title')]}
            actions={
              <>
                <SupportTicketExportMenu
                  tickets={tickets}
                  loading={loading}
                  buttonClassName={workspaceStyles.buttonSecondary}
                />
                <button onClick={creation.open} type="button" className="support-new-ticket">
                  <AddOutlinedIcon aria-hidden="true" fontSize="small" />
                  {t('supportTickets.newTicket')}
                </button>
              </>
            }
          />

          <SupportTicketKpis
            summary={queue.summary}
            loading={loading}
            error={Boolean(error)}
            locale={locale}
            activeScope={navigation.activeTab}
            onScopeChange={navigation.setActiveTab}
          />
          {error ? (
            <EnterpriseState
              variant="error"
              title={t('supportTickets.error')}
              description={error}
              actions={
                <button type="button" onClick={() => void fetchTickets()}>
                  {t('enterpriseUi.detail.retry')}
                </button>
              }
            />
          ) : null}
          <SupportTicketQueuePanel
            variant="directory"
            pendingChanges={queue.heldChangeCount}
            onShowChanges={() => void fetchTickets()}
            summary={queue.summary}
            totalCountKnown={totalCountKnown}
            detailHref={navigation.detailHref}
            onNavigate={rememberPosition}
            onPreview={setPreviewId}
            clearDirectoryFilters={navigation.clearFilters}
            priorityInfo={priorityInfo}
            activeTab={navigation.activeTab}
            filterPriority={navigation.filterPriority}
            filterStatuses={navigation.filterStatuses}
            filteredTickets={tickets}
            formatDateTime={value => formatBusinessDateTime(value, locale)}
            getSlaLabel={slaLabel}
            getSlaTone={getSlaTone}
            isDark={theme === 'dark'}
            loadFailed={Boolean(error)}
            loading={loading}
            locale={locale}
            queueDisplayCount={totalCount}
            queuePage={queuePage}
            queueSort={navigation.queueSort}
            queueTotalPages={totalPages}
            canGoNextPage={canGoNext}
            searchTerm={navigation.searchTerm}
            selectedTicket={null}
            setActiveTab={navigation.setActiveTab}
            setFilterPriority={navigation.setFilterPriority}
            setFilterStatuses={navigation.setFilterStatuses}
            setQueuePage={setQueuePage}
            setQueueSort={navigation.setQueueSort}
            setSearchTerm={navigation.setSearchTerm}
            setShowNewTicketModal={creation.open}
            statusInfo={statusInfo}
            t={t}
            tickets={tickets}
            visibleTickets={tickets}
          />
        </div>
      </SupportWorkspaceFrame>
      <SupportTicketQuickPreview
        id={previewId}
        revision={previewRevision}
        theme={theme}
        locale={locale}
        t={t}
        onClose={() => setPreviewId(null)}
        loadTicket={loadTicket}
        fullHref={navigation.detailHref}
        onNavigate={rememberPosition}
        statusLabel={ticket => statusInfo[ticket.status]?.label || ticket.status}
        priorityLabel={ticket => priorityInfo[ticket.priority]?.label || ticket.priority}
        slaLabel={ticket => slaLabel(ticket.sla)}
      />

      {creation.isOpen && (
        <NewTicketModal
          {...supportModalStyles}
          {...nativeSelectStyles(theme)}
          draftLocked={creation.draftLocked}
          maxFileMb={maxFileMb}
          attachments={creation.session.attachments}
          createdTicketId={creation.session.ticketId}
          onFilesSelected={creation.addFiles}
          onRemoveAttachment={creation.removeAttachment}
          onOpenCreatedTicket={openCreatedTicket}
          availableDepartments={team.departments.filter(department => department.id !== userDepartmentId)}
          formData={creation.form}
          locale={locale}
          submitting={creation.submitting}
          error={creation.error}
          onClose={creation.requestClose}
          onSubmit={creation.submit}
          setFormData={creation.setForm}
          t={t}
          userDepartmentId={userDepartmentId}
          userDepartmentName={userDepartmentName}
        />
      )}
    </>
  );
}
