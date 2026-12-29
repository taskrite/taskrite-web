import React from 'react';
import ArrowBackOutlinedIcon from '@/components/icons/material/ArrowBackOutlined';
import ArrowDownwardOutlinedIcon from '@/components/icons/material/ArrowDownwardOutlined';
import DeliveryFollowups from '@/features/delivery-control/components/DeliveryFollowups';
import { translate, translateFor } from '@/i18n';
import { getSortLocale } from '@/lib/format/localeFormatting';
import { useConversationScroll } from '../../hooks/useConversationScroll';
import { useInspectorPreference } from '../../hooks/useInspectorPreference';
import {
  SUPPORT_TICKET_DONE_STATUSES,
  type CdnFile,
  type DepartmentUser,
  type PriorityInfoMap,
  type SlaTone,
  type StatusInfoMap,
  type SupportTicket,
  type SupportTicketStatus,
  type TicketDetailTab,
  type TicketHistoryEntry,
  type TicketSla,
} from '../../types';
import { isShortcutBlocked } from '../../utils/supportQueueOrder';
import type { SupportMenuItem } from '../SupportMenuButton';
import SupportTicketAttachmentsTab from './SupportTicketAttachmentsTab';
import SupportTicketDetailActions from './SupportTicketDetailActions';
import SupportTicketDetailMeta from './SupportTicketDetailMeta';
import SupportTicketDetailTabs, { ticketTabId, ticketTabPanelId } from './SupportTicketDetailTabs';
import SupportTicketDetailsTab from './SupportTicketDetailsTab';
import SupportTicketHistoryTab from './SupportTicketHistoryTab';
import SupportTicketMetadataSidebar from './SupportTicketMetadataSidebar';
import SupportTicketResponseComposer from './SupportTicketResponseComposer';
import SupportTicketResponsesTab from './SupportTicketResponsesTab';
import TicketInspectorDrawer from './TicketInspectorDrawer';

/** From this width on (Tailwind `xl`) the inspector is shown next to the conversation. */
const INSPECTOR_BESIDE_MIN_WIDTH = 1280;

type SupportTicketDetailPanelProps = {
  productId?: number;
  fullPage?: boolean;
  assigneeMenuRef: React.RefObject<HTMLDivElement | null>;
  assigneeOptions: DepartmentUser[];
  cdnDragOver: boolean;
  cdnFiles: CdnFile[];
  cdnUploading: boolean;
  detailPanelRef: React.RefObject<HTMLDivElement | null>;
  detailTab: TicketDetailTab;
  formatAbsoluteDateTime: (dateString: string) => string;
  formatDateTime: (dateString: string) => string;
  formatSlaMinutes: (minutes?: number | null) => string;
  getDepartmentIdFromValue: (value: unknown, fallbackName?: string) => number | null;
  getHistoryIcon: (actionType: string) => { bubble: string; icon: React.ReactNode };
  getHistoryLabel: (entry: TicketHistoryEntry) => string;
  getSlaLabel: (sla?: TicketSla | null) => string;
  getSlaTone: (sla?: TicketSla | null) => SlaTone;
  handleAddResponse: () => void;
  handleAssigneeChange: (nextAssigneeId: number | null) => Promise<void>;
  handleCdnDelete: (fileId: number) => void;
  handleCdnUpload: (file: File) => void;
  handleDownloadCdnFile: (fileId: number, fileName: string) => void;
  handleStatusChange: (newStatus: SupportTicketStatus) => Promise<void>;
  /** Optional: when present the header offers a priority menu. */
  handlePriorityChange?: (priority: SupportTicket['priority']) => Promise<void>;
  inputBase: string;
  canAssignSupportTickets: boolean;
  canAccessTaskBoard?: boolean;
  isDark: boolean;
  loadingAssignees: boolean;
  loadingCdnFiles: boolean;
  loadingHistory: boolean;
  locale: string;
  nativeOptionStyle: React.CSSProperties;
  nativeSelectThemeStyle: React.CSSProperties;
  openConvertTaskModal: () => void;
  priorityChip: (priority: string, size?: 'sm' | 'xs') => string;
  priorityInfo: PriorityInfoMap;
  queueMetaChip: (tone: SlaTone, label: string) => React.ReactNode;
  responseText: string;
  replySending?: boolean;
  replyOutcomeUnknown?: boolean;
  responseTextareaRef: React.RefObject<HTMLTextAreaElement | null>;
  responsesListRef: React.RefObject<HTMLDivElement | null>;
  selectedTicket: SupportTicket;
  setCdnDragOver: React.Dispatch<React.SetStateAction<boolean>>;
  setDetailTab: React.Dispatch<React.SetStateAction<TicketDetailTab>>;
  setResponseText: React.Dispatch<React.SetStateAction<string>>;
  setSelectedTicket: React.Dispatch<React.SetStateAction<SupportTicket | null>>;
  setShowAssigneeMenu: React.Dispatch<React.SetStateAction<boolean>>;
  showAssigneeMenu: boolean;
  statusInfo: StatusInfoMap;
  statusSelectStyle: (status: string) => string;
  t: (key: string) => string;
  ticketHistory: TicketHistoryEntry[];
  user?: { userId?: number | null; name?: string | null } | null;
};

export default function SupportTicketDetailPanel({
  productId,
  fullPage = false,
  assigneeMenuRef,
  assigneeOptions,
  cdnDragOver,
  cdnFiles,
  cdnUploading,
  detailPanelRef,
  detailTab,
  formatAbsoluteDateTime,
  formatDateTime,
  formatSlaMinutes,
  getDepartmentIdFromValue,
  getHistoryIcon,
  getHistoryLabel,
  getSlaLabel,
  getSlaTone,
  handleAddResponse,
  handleAssigneeChange,
  handleCdnDelete,
  handleCdnUpload,
  handleDownloadCdnFile,
  handleStatusChange,
  handlePriorityChange,
  inputBase,
  canAssignSupportTickets,
  canAccessTaskBoard = false,
  isDark,
  loadingAssignees,
  loadingCdnFiles,
  loadingHistory,
  locale,
  nativeOptionStyle,
  nativeSelectThemeStyle,
  openConvertTaskModal,
  priorityChip,
  priorityInfo,
  queueMetaChip,
  responseText,
  replySending,
  replyOutcomeUnknown,
  responseTextareaRef,
  responsesListRef,
  selectedTicket,
  setCdnDragOver,
  setDetailTab,
  setResponseText,
  setSelectedTicket,
  setShowAssigneeMenu,
  showAssigneeMenu,
  statusInfo,
  statusSelectStyle,
  t,
  ticketHistory,
  user,
}: SupportTicketDetailPanelProps) {
  const Heading = fullPage ? 'h1' : 'h2';
  const tx = (key: string, params?: Record<string, string | number>) =>
    translate(locale, `supportDetail.${key}`, params);
  const inspectorPreference = useInspectorPreference();
  const [inspectorDrawerOpen, setInspectorDrawerOpen] = React.useState(false);
  const conversation = useConversationScroll(selectedTicket, detailTab, user?.userId);
  const { scrollRef: contentScrollRef, unseenCount } = conversation;
  const ticketProductId = productId || Number(selectedTicket.productId);
  const done = SUPPORT_TICKET_DONE_STATUSES.includes(selectedTicket.status);
  const moreActions: SupportMenuItem[] = [
    ...(canAssignSupportTickets
      ? [
          {
            key: 'assign',
            label: translate(locale, 'ui.supportTicketDetailPanel.assign'),
            onSelect: () => openAssigneeControl(),
          },
        ]
      : []),
    ...(canAccessTaskBoard && !done
      ? [{ key: 'convert', label: tx('convertToTask'), onSelect: () => openConvertTaskModal() }]
      : []),
  ];

  const closeTicket = () => setSelectedTicket(null);
  const resolve = () => void handleStatusChange('resolved');

  const focusReplyComposer = () => {
    setDetailTab('responses');
    window.setTimeout(() => {
      responseTextareaRef.current?.focus();
      contentScrollRef.current?.scrollTo({ top: contentScrollRef.current.scrollHeight, behavior: 'smooth' });
    }, 0);
  };

  const openAssigneeControl = () => {
    if (!canAssignSupportTickets) return;
    inspectorPreference.expand();
    if (window.innerWidth < INSPECTOR_BESIDE_MIN_WIDTH) setInspectorDrawerOpen(true);
    setShowAssigneeMenu(true);
    window.setTimeout(() => {
      assigneeMenuRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 0);
  };

  React.useEffect(() => {
    const actionByKey: Record<string, (() => void) | false> = {
      r: focusReplyComposer,
      a: canAssignSupportTickets && openAssigneeControl,
      e: !done && resolve,
    };
    const onKey = (event: KeyboardEvent) => {
      if (isShortcutBlocked(event, '[role="dialog"], [role="menu"]')) return;
      const action = actionByKey[event.key.toLowerCase()];
      if (!action) return;
      event.preventDefault();
      action();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });
  const inspector = (
    <SupportTicketMetadataSidebar
      productId={ticketProductId || 0}
      currentUserId={user?.userId ?? null}
      assigneeMenuRef={assigneeMenuRef}
      assigneeOptions={assigneeOptions}
      formatAbsoluteDateTime={formatAbsoluteDateTime}
      formatDateTime={formatDateTime}
      formatSlaMinutes={formatSlaMinutes}
      getDepartmentIdFromValue={getDepartmentIdFromValue}
      getSlaLabel={getSlaLabel}
      getSlaTone={getSlaTone}
      handleAssigneeChange={handleAssigneeChange}
      handleStatusChange={handleStatusChange}
      isDark={isDark}
      canAssignSupportTickets={canAssignSupportTickets}
      canAccessTaskBoard={canAccessTaskBoard}
      loadingAssignees={loadingAssignees}
      locale={locale}
      nativeOptionStyle={nativeOptionStyle}
      nativeSelectThemeStyle={nativeSelectThemeStyle}
      openConvertTaskModal={openConvertTaskModal}
      priorityChip={priorityChip}
      priorityInfo={priorityInfo}
      queueMetaChip={queueMetaChip}
      selectedTicket={selectedTicket}
      setShowAssigneeMenu={setShowAssigneeMenu}
      showAssigneeMenu={showAssigneeMenu}
      statusInfo={statusInfo}
      statusSelectStyle={statusSelectStyle}
      t={t}
    />
  );
  return (
    <div
      ref={detailPanelRef}
      tabIndex={-1}
      role="region"
      aria-labelledby={`support-ticket-title-${selectedTicket.id}`}
      className="support-ticket-detail-panel flex min-w-0 flex-1 flex-col overflow-hidden"
    >
      <header className="support-detail-header">
        <div className="support-detail-top">
          <div className="min-w-0">
            {!fullPage ? (
              <button type="button" onClick={closeTicket} className="support-detail-back lg:hidden">
                <ArrowBackOutlinedIcon aria-hidden="true" fontSize="small" />
                {tx('back')}
              </button>
            ) : null}
            <span className="ticket-id">SUP-{selectedTicket.id}</span>
            <Heading id={`support-ticket-title-${selectedTicket.id}`} className="support-detail-title">
              {selectedTicket.title}
            </Heading>
          </div>
          <SupportTicketDetailActions
            done={done}
            locale={locale}
            moreActions={moreActions}
            inspectorCollapsed={inspectorPreference.collapsed}
            onReply={focusReplyComposer}
            onResolve={resolve}
            onOpenInspectorDrawer={() => setInspectorDrawerOpen(true)}
            onToggleInspector={inspectorPreference.toggle}
            onClose={fullPage ? undefined : closeTicket}
            t={t}
          />
        </div>
        <SupportTicketDetailMeta
          ticket={selectedTicket}
          locale={locale}
          statusInfo={statusInfo}
          priorityInfo={priorityInfo}
          slaChip={queueMetaChip(getSlaTone(selectedTicket.sla), getSlaLabel(selectedTicket.sla))}
          formatDateTime={formatDateTime}
          onStatusChange={status => void handleStatusChange(status)}
          onPriorityChange={handlePriorityChange && (priority => void handlePriorityChange(priority))}
        />
        <p className="support-detail-shortcuts">{translate(locale, 'supportPeople.shortcuts')}</p>
        <SupportTicketDetailTabs
          ticketId={selectedTicket.id}
          activeTab={detailTab}
          counts={{
            responses: selectedTicket.responses.length,
            attachments: cdnFiles.length,
            history: ticketHistory.length,
          }}
          locale={locale}
          onSelect={setDetailTab}
        />
      </header>

      <div className="flex min-h-0 flex-1 flex-col xl:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div
            data-ticket-scroll
            ref={contentScrollRef}
            onScroll={conversation.onScroll}
            id={ticketTabPanelId(selectedTicket.id)}
            role="tabpanel"
            aria-labelledby={ticketTabId(selectedTicket.id, detailTab)}
            className="relative min-h-0 flex-1 overflow-y-auto"
          >
            {(detailTab === 'details' || detailTab === 'responses') && (
              <div className="px-4">
                <DeliveryFollowups
                  productId={ticketProductId || undefined}
                  workType="Ticket"
                  workId={selectedTicket.id}
                  userId={user?.userId}
                  locale={locale.startsWith('tr') ? 'tr' : 'en'}
                  theme={
                    isDark /* eslint-disable-line no-restricted-syntax -- CSS/library theme hook, not a Tailwind utility */
                      ? 'dark'
                      : 'light'
                  }
                />
              </div>
            )}
            {detailTab === 'responses' && (
              <SupportTicketResponsesTab
                formatDateTime={formatDateTime}
                isDark={isDark}
                locale={locale}
                responsesListRef={responsesListRef}
                selectedTicket={selectedTicket}
                t={t}
                user={user}
              />
            )}

            {detailTab === 'details' && (
              <SupportTicketDetailsTab
                canAccessTaskBoard={canAccessTaskBoard}
                formatDateTime={formatDateTime}
                isDark={isDark}
                locale={locale}
                selectedTicket={selectedTicket}
                t={t}
              />
            )}

            {detailTab === 'history' && (
              <SupportTicketHistoryTab
                formatDateTime={formatDateTime}
                getHistoryIcon={getHistoryIcon}
                getHistoryLabel={getHistoryLabel}
                loadingHistory={loadingHistory}
                priorityChip={priorityChip}
                priorityInfo={priorityInfo}
                statusInfo={statusInfo}
                t={t}
                ticketHistory={ticketHistory}
              />
            )}

            {detailTab === 'attachments' && (
              <SupportTicketAttachmentsTab
                cdnDragOver={cdnDragOver}
                cdnFiles={cdnFiles}
                cdnUploading={cdnUploading}
                handleCdnDelete={handleCdnDelete}
                handleCdnUpload={handleCdnUpload}
                handleDownloadCdnFile={handleDownloadCdnFile}
                isDark={isDark}
                loadingCdnFiles={loadingCdnFiles}
                locale={locale}
                setCdnDragOver={setCdnDragOver}
              />
            )}
          </div>

          {detailTab === 'responses' && unseenCount > 0 ? (
            <div className="support-new-messages">
              <button type="button" onClick={() => conversation.scrollToLatest(true)}>
                <ArrowDownwardOutlinedIcon aria-hidden="true" fontSize="small" />
                {unseenCount === 1 ? tx('newMessage') : tx('newMessages', { count: unseenCount })}
              </button>
            </div>
          ) : null}
          {detailTab === 'responses' && (
            <SupportTicketResponseComposer
              productId={ticketProductId || 0}
              ticketId={selectedTicket.id}
              assigneeOptions={assigneeOptions}
              linkedTasks={selectedTicket.linkedTasks || []}
              handleAddResponse={handleAddResponse}
              inputBase={inputBase}
              locale={locale}
              responseText={responseText}
              replySending={replySending}
              replyOutcomeUnknown={replyOutcomeUnknown}
              responseTextareaRef={responseTextareaRef}
              setDetailTab={setDetailTab}
              setResponseText={setResponseText}
              t={t}
              user={user}
            />
          )}
        </div>

        {!inspectorPreference.collapsed && !inspectorDrawerOpen ? (
          <div className="support-detail-inspector hidden min-h-0 xl:block xl:w-[296px] xl:shrink-0 xl:border-l">
            {inspector}
          </div>
        ) : null}
        <TicketInspectorDrawer
          open={inspectorDrawerOpen}
          onClose={() => setInspectorDrawerOpen(false)}
          label={translateFor(getSortLocale(locale).startsWith('tr'), 'ui.supportTicketDetailPanel.ticketInspector')}
          closeLabel={t('common.close')}
        >
          {inspector}
        </TicketInspectorDrawer>
      </div>
    </div>
  );
}
