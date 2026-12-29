import React from 'react';
import { Link } from 'react-router-dom';
import EnterpriseState from '@/components/feedback/EnterpriseState';
import { useAppDialog } from '@/context/AppDialogContext';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { findBillingFeature, useBillingOverview } from '@/features/billing/hooks/useBillingOverview';
import { formatBusinessDateTime } from '@/lib/format/businessTime';
import { useDismissibleMenu } from '../hooks/useDismissibleMenu';
import { useQueueNeighbours } from '../hooks/useQueueNeighbours';
import type { ReplyDraftHandle } from '../hooks/useReplyDraft';
import { useSupportReply } from '../hooks/useSupportReply';
import { useSupportTeam } from '../hooks/useSupportTeam';
import { useSupportTicketDetail } from '../hooks/useSupportTicketDetail';
import { useSupportTicketNavigation } from '../hooks/useSupportTicketNavigation';
import { useSupportTicketRealtime } from '../hooks/useSupportTicketRealtime';
import { useTicketAssignees } from '../hooks/useTicketAssignees';
import { useTicketAttachments } from '../hooks/useTicketAttachments';
import { useTicketConversion } from '../hooks/useTicketConversion';
import { useTicketHistory } from '../hooks/useTicketHistory';
import { useTicketLoader } from '../hooks/useTicketLoader';
import { useTicketUpdates } from '../hooks/useTicketUpdates';
import type { TicketHistoryEntry } from '../types';
import { formatSlaMinutes, getSlaLabel, getSlaTone } from '../utils/ticketDisplay';
import {
  buildPriorityInfo,
  buildStatusInfo,
  nativeSelectStyles,
  priorityChip,
  statusSelectStyle,
  supportModalStyles,
} from '../utils/ticketStyles';
import SupportTicketDetailPanel from './detail/SupportTicketDetailPanel';
import SupportTicketPager from './detail/SupportTicketPager';
import { getHistoryIcon, toneChip } from './detail/ticketDetailVisuals';
import ConvertTicketToTaskModal from './dialogs/ConvertTicketToTaskModal';
import SupportWorkspaceFrame from './SupportWorkspaceFrame';

type Props = {
  /** Null when the URL holds no valid ticket number. */
  routeTicketId: number | null;
  reply: ReplyDraftHandle;
};

/** The page of one ticket. It is mounted anew for every ticket, so nothing leaks from one to the next. */
export default function SupportTicketDetailView({ routeTicketId, reply }: Props) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const { t, locale } = useI18n();
  const { currentProductId } = useProduct();
  const { user } = useAuth();
  const { authorizationStatus, isRestrictedSupportUser } = useWorkspaceExperience();
  const canAccessTaskBoard = authorizationStatus === 'authorized' && !isRestrictedSupportUser;
  const { overview: billingOverview } = useBillingOverview({ entitlementsOnly: true });

  const team = useSupportTeam(currentProductId, user?.userId);
  const navigation = useSupportTicketNavigation(currentProductId);
  const { detailTab } = navigation;
  const detail = useSupportTicketDetail(routeTicketId, useTicketLoader(currentProductId, team));
  const { ticket, load: loadTicket } = detail;
  const dialog = useAppDialog(() => `${currentProductId}:${ticket?.id}`);

  const history = useTicketHistory(currentProductId);
  const { load: loadHistory } = history;
  const attachments = useTicketAttachments({
    productId: currentProductId,
    ticket,
    maxUploadMb: findBillingFeature(billingOverview, 'MaxUploadFileMb')?.limitValue,
    dialog,
    reloadHistory: loadHistory,
  });

  const refreshTicket = async (ticketId: number) => {
    await loadTicket(ticketId);
    await loadHistory(ticketId);
  };

  const reloadAfterReply = React.useCallback(
    (ticketId: number, isCurrent: () => boolean) =>
      void loadTicket(ticketId, { isCurrent, afterLoad: () => loadHistory(ticketId, isCurrent) }),
    [loadTicket, loadHistory],
  );
  const { setText: setResponseText, send: sendReply } = useSupportReply({
    reply,
    productId: currentProductId,
    routeTicketId,
    ticket,
    detailState: detail.state,
    authorizationStatus,
    canSend: Boolean(user?.userId),
    onSent: reloadAfterReply,
  });

  React.useEffect(() => {
    if (detailTab === 'history' && ticket) void loadHistory(ticket.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads when the tab or ticket is opened, not when the ticket is refreshed
  }, [detailTab, ticket?.id]);

  const refreshOnRealtime = async (ticketId: number, isActive: () => boolean) => {
    await loadTicket(ticketId);
    if (!isActive()) return;
    await loadHistory(ticketId);
    if (!isActive()) return;
    await attachments.load(ticketId);
  };
  useSupportTicketRealtime(currentProductId, {
    onChange: ({ action, ticketId }, isActive) => {
      const current = detail.ticketRef.current;
      if (!current || (ticketId && ticketId !== current.id)) return;
      if (action === 'deleted') {
        detail.markDeleted();
        history.clear();
        attachments.clear();
        return;
      }
      void refreshOnRealtime(current.id, isActive);
    },
    onResync: isActive => {
      if (detail.ticketRef.current) void refreshOnRealtime(detail.ticketRef.current.id, isActive);
    },
  });

  React.useEffect(() => {
    if (ticket && detailTab === 'attachments') void attachments.load(ticket.id);
    else attachments.clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loads when the tab or ticket is opened, not when the ticket is refreshed
  }, [ticket?.id, detailTab]);

  const assigneeMenu = useDismissibleMenu();
  const assignees = useTicketAssignees({
    productId: currentProductId,
    ticket,
    departmentCount: team.departments.length,
    getDepartmentIdFromValue: team.getDepartmentIdFromValue,
  });
  const updates = useTicketUpdates({
    productId: currentProductId,
    ticket,
    setTicket: detail.setTicket,
    canAssign: team.canAssign,
    assignees: assignees.people,
    refreshTicket,
  });
  const conversion = useTicketConversion({ productId: currentProductId, ticket, canAccessTaskBoard, refreshTicket });
  const neighbours = useQueueNeighbours(
    `${user?.userId}:${currentProductId}`,
    navigation.listQuery,
    routeTicketId,
    navigation.detailHref,
  );

  const detailPanelRef = React.useRef<HTMLDivElement | null>(null);
  const responseTextareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const responsesListRef = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    if (detailTab !== 'responses') return;
    const element = responsesListRef.current;
    if (!element) return;
    const frameId = window.requestAnimationFrame(() => {
      element.scrollTop = element.scrollHeight;
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [detailTab, ticket?.id, ticket?.responses.length]);

  const workspaceStyles = getWorkspaceStyles(theme);
  const selectStyles = nativeSelectStyles(theme);
  const formatDateTime = (value: string) => formatBusinessDateTime(value, locale);
  const historyLabel = (entry: TicketHistoryEntry) => {
    const key = `supportTickets.history.${entry.actionType}`;
    const label = t(key);
    return label !== key ? label : entry.actionType;
  };

  return (
    <>
      <SupportWorkspaceFrame pageBackground={workspaceStyles.pageBg}>
        <div>
          <div className="ticket-detail-nav">
            <Link className="ticket-back" to={navigation.directoryHref}>
              <span aria-hidden="true">{'\u2190'}</span>
              {t('supportWorkspace.back')}
            </Link>
            {neighbours && <SupportTicketPager locale={locale} {...neighbours} />}
          </div>
          <div className="ticket-detail-workspace mt-3">
            {detail.state === 'ready' && ticket ? (
              <SupportTicketDetailPanel
                {...selectStyles}
                fullPage
                productId={currentProductId || undefined}
                assigneeMenuRef={assigneeMenu.menuRef}
                assigneeOptions={assignees.people}
                cdnDragOver={attachments.dragOver}
                cdnFiles={attachments.files}
                cdnUploading={attachments.uploading}
                detailPanelRef={detailPanelRef}
                detailTab={detailTab}
                formatAbsoluteDateTime={formatDateTime}
                formatDateTime={formatDateTime}
                formatSlaMinutes={formatSlaMinutes}
                getDepartmentIdFromValue={team.getDepartmentIdFromValue}
                getHistoryIcon={getHistoryIcon}
                getHistoryLabel={historyLabel}
                getSlaLabel={sla => getSlaLabel(sla, locale)}
                getSlaTone={getSlaTone}
                handleAddResponse={sendReply}
                handleAssigneeChange={updates.changeAssignee}
                handleCdnDelete={attachments.remove}
                handleCdnUpload={attachments.upload}
                handleDownloadCdnFile={attachments.download}
                handleStatusChange={updates.changeStatus}
                handlePriorityChange={updates.changePriority}
                inputBase={`${workspaceStyles.inputSoft} focus:outline-none focus:ring-2 focus:ring-blue-500/30`}
                canAssignSupportTickets={team.canAssign}
                canAccessTaskBoard={canAccessTaskBoard}
                isDark={isDark}
                loadingAssignees={assignees.loading}
                loadingCdnFiles={attachments.loading}
                loadingHistory={history.loading}
                locale={locale}
                openConvertTaskModal={conversion.open}
                priorityChip={priorityChip}
                priorityInfo={buildPriorityInfo(t)}
                queueMetaChip={toneChip}
                responseText={reply.draft.text}
                replySending={reply.draft.sending}
                replyOutcomeUnknown={reply.draft.result?.kind === 'unknown'}
                responseTextareaRef={responseTextareaRef}
                responsesListRef={responsesListRef}
                selectedTicket={ticket}
                setCdnDragOver={attachments.setDragOver}
                setDetailTab={navigation.setDetailTab}
                setResponseText={setResponseText}
                setSelectedTicket={detail.setTicket}
                setShowAssigneeMenu={assigneeMenu.setOpen}
                showAssigneeMenu={assigneeMenu.open}
                statusInfo={buildStatusInfo(t)}
                statusSelectStyle={statusSelectStyle}
                t={t}
                ticketHistory={history.entries}
                user={user}
              />
            ) : (
              <div className="w-full p-4">
                <EnterpriseState
                  variant={detail.state === 'loading' ? 'loading' : 'error'}
                  title={t(`enterpriseUi.detail.${detail.state}`)}
                  actions={
                    detail.state === 'error' && routeTicketId ? (
                      <button type="button" onClick={() => void loadTicket(routeTicketId)}>
                        {t('enterpriseUi.detail.retry')}
                      </button>
                    ) : undefined
                  }
                />
              </div>
            )}
          </div>
        </div>
      </SupportWorkspaceFrame>
      {canAccessTaskBoard && conversion.isOpen && ticket && (
        <ConvertTicketToTaskModal
          {...supportModalStyles}
          {...selectStyles}
          convertTaskForm={conversion.form}
          convertingToTask={conversion.converting}
          isDark={isDark}
          locale={locale}
          onClose={conversion.close}
          onSubmit={conversion.submit}
          selectedTicket={ticket}
          setConvertTaskForm={conversion.setForm}
          productId={currentProductId}
          createdTask={conversion.createdTask}
        />
      )}
    </>
  );
}
