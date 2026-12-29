import React from 'react';
import UserAvatar from '@/components/ui/UserAvatar';
import { translate, translateFor } from '@/i18n';
import { getSortLocale } from '@/lib/format/localeFormatting';
import { DEPARTMENT_COLORS } from '../../constants';
import {
  SUPPORT_TICKET_DONE_STATUSES,
  SUPPORT_TICKET_STATUSES,
  type DepartmentUser,
  type PriorityInfoMap,
  type SlaTone,
  type StatusInfoMap,
  type SupportTicket,
  type SupportTicketStatus,
  type TicketSla,
} from '../../types';
import SupportTicketPeopleInsights from './SupportTicketPeopleInsights';
import SupportTicketSlaPanel from './SupportTicketSlaPanel';
import TicketAssigneePicker from './TicketAssigneePicker';
import TicketLinkedTasks from './TicketLinkedTasks';

type SupportTicketMetadataSidebarProps = {
  productId?: number;
  currentUserId?: number | null;
  assigneeMenuRef: React.RefObject<HTMLDivElement | null>;
  assigneeOptions: DepartmentUser[];
  formatAbsoluteDateTime: (dateString: string) => string;
  formatDateTime: (dateString: string) => string;
  formatSlaMinutes: (minutes?: number | null) => string;
  getDepartmentIdFromValue: (value: unknown, fallbackName?: string) => number | null;
  getSlaLabel: (sla?: TicketSla | null) => string;
  getSlaTone: (sla?: TicketSla | null) => SlaTone;
  handleAssigneeChange: (nextAssigneeId: number | null) => Promise<void>;
  handleStatusChange: (newStatus: SupportTicketStatus) => Promise<void>;
  isDark: boolean;
  canAssignSupportTickets: boolean;
  canAccessTaskBoard: boolean;
  loadingAssignees: boolean;
  locale: string;
  nativeOptionStyle: React.CSSProperties;
  nativeSelectThemeStyle: React.CSSProperties;
  openConvertTaskModal: () => void;
  priorityChip: (priority: string, size?: 'sm' | 'xs') => string;
  priorityInfo: PriorityInfoMap;
  queueMetaChip: (tone: SlaTone, label: string) => React.ReactNode;
  selectedTicket: SupportTicket;
  setShowAssigneeMenu: React.Dispatch<React.SetStateAction<boolean>>;
  showAssigneeMenu: boolean;
  statusInfo: StatusInfoMap;
  statusSelectStyle: (status: string) => string;
  t: (key: string) => string;
};

function Section({
  title,
  subtitle,
  defaultOpen = true,
  children,
}: {
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  return (
    <section className="border-b last:border-b-0 border-tr-border">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(current => !current)}
        className="support-property-toggle flex w-full items-start justify-between gap-3 px-4 py-2.5 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800/45"
      >
        <span>
          <span className="support-property-title">{title}</span>
          {subtitle ? <span className="support-secondary mt-1 block">{subtitle}</span> : null}
        </span>
        <svg
          className={`mt-0.5 h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''} text-tr-text-tertiary`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {open ? <div className="px-4 pb-3">{children}</div> : null}
    </section>
  );
}

export default function SupportTicketMetadataSidebar({
  productId = 0,
  currentUserId = null,
  assigneeMenuRef,
  assigneeOptions,
  getDepartmentIdFromValue,
  handleAssigneeChange,
  handleStatusChange,
  isDark,
  canAssignSupportTickets,
  canAccessTaskBoard,
  loadingAssignees,
  locale,
  nativeOptionStyle,
  nativeSelectThemeStyle,
  openConvertTaskModal,
  priorityChip,
  priorityInfo,
  selectedTicket,
  setShowAssigneeMenu,
  showAssigneeMenu,
  statusInfo,
  statusSelectStyle,
  t,
}: SupportTicketMetadataSidebarProps) {
  const isTr = getSortLocale(locale).startsWith('tr');
  const hasAssignableDepartment = Boolean(
    getDepartmentIdFromValue(selectedTicket.toDepartmentId, selectedTicket.toDepartment),
  );
  const linkedTasks = selectedTicket.linkedTasks || [];
  const statusLocked = SUPPORT_TICKET_DONE_STATUSES.includes(selectedTicket.status);

  return (
    <aside
      className="support-ticket-inspector h-full w-full shrink-0 overflow-y-auto bg-[#f8fafd] dark:bg-[#111e32]"
      aria-label={translateFor(isTr, 'ui.supportTicketMetadataSidebar.ticketInspector')}
    >
      <div>
        <Section title={translateFor(isTr, 'ui.supportTicketMetadataSidebar.overview')}>
          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-tr-text-tertiary">
                  {t('supportTickets.sidebar.status')}
                </p>
                <select
                  aria-label={t('supportTickets.sidebar.status')}
                  value={selectedTicket.status}
                  onChange={e => void handleStatusChange(e.target.value as SupportTicketStatus)}
                  disabled={statusLocked}
                  style={nativeSelectThemeStyle}
                  className={`w-full appearance-none ${statusSelectStyle(selectedTicket.status)} ${statusLocked ? 'opacity-60 cursor-not-allowed' : ''}`}
                >
                  {/* "completed" is set by workflows, so it is offered only when the ticket already has it. */}
                  {SUPPORT_TICKET_STATUSES.filter(
                    status => status !== 'completed' || selectedTicket.status === 'completed',
                  ).map(status => (
                    <option key={status} style={nativeOptionStyle} value={status}>
                      {statusInfo[status]?.label || status}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-tr-text-tertiary">
                  {t('supportTickets.sidebar.priority')}
                </p>
                <div className="flex min-h-[38px] items-center">
                  <span className={priorityChip(selectedTicket.priority, 'sm')}>
                    {priorityInfo[selectedTicket.priority]?.label || selectedTicket.priority}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </Section>

        <Section title="SLA">
          <SupportTicketSlaPanel ticket={selectedTicket} locale={locale} />
        </Section>

        <Section
          title={translate(locale, 'ui.supportTicketMetadataSidebar.people')}
          subtitle={translate(locale, 'ui.supportTicketMetadataSidebar.reporterOwnerContext')}
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <UserAvatar
                displayName={selectedTicket.createdBy.name}
                profileImageUrl={selectedTicket.createdBy.avatarUrl ?? selectedTicket.createdBy.profileImageUrl ?? null}
                size="md"
                isDark={isDark}
                className="h-9 w-9"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-tr-text-primary">{selectedTicket.createdBy.name}</p>
                <span
                  className={`mt-1 inline-flex rounded px-1.5 py-0.5 text-[11px] font-semibold ${DEPARTMENT_COLORS[selectedTicket.createdBy.department] || 'bg-tr-surface-hover text-tr-text-tertiary'}`}
                >
                  {selectedTicket.createdBy.department}
                </span>
              </div>
            </div>

            <TicketAssigneePicker
              menuRef={assigneeMenuRef}
              open={showAssigneeMenu}
              setOpen={setShowAssigneeMenu}
              assignee={selectedTicket.assignedTo}
              options={assigneeOptions}
              canOpen={canAssignSupportTickets && !loadingAssignees && hasAssignableDepartment}
              currentUserId={currentUserId}
              isDark={isDark}
              locale={locale}
              onChange={handleAssigneeChange}
              t={t}
            />
          </div>
        </Section>

        {productId > 0 && (
          <div className="support-people">
            <SupportTicketPeopleInsights
              productId={productId}
              ticketId={selectedTicket.id}
              locale={locale}
              refreshKey={selectedTicket.updatedAt}
              statusLabel={status => statusInfo[status]?.label || status}
            />
          </div>
        )}

        {canAccessTaskBoard && (
          <Section
            title={translate(locale, 'ui.supportTicketMetadataSidebar.relations')}
            subtitle={translate(locale, 'ui.supportTicketMetadataSidebar.linkedWorkConnectedModules')}
            defaultOpen={linkedTasks.length > 0}
          >
            <TicketLinkedTasks
              tasks={linkedTasks}
              locale={locale}
              priorityInfo={priorityInfo}
              priorityChip={priorityChip}
              t={t}
            />
            <button
              type="button"
              onClick={openConvertTaskModal}
              className="mt-4 inline-flex w-full items-center justify-center rounded-md bg-blue-600 px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              {translate(locale, 'ui.supportTicketMetadataSidebar.convertTask')}
            </button>
          </Section>
        )}
      </div>
    </aside>
  );
}
