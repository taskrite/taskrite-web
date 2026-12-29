import React from 'react';
import clsx from 'clsx';
import ArrowBackRoundedIcon from '@/components/icons/material/ArrowBackRounded';
import ForumOutlinedIcon from '@/components/icons/material/ForumOutlined';
import ContentCopyRoundedIcon from '@/components/icons/material/ContentCopyRounded';
import BlockRoundedIcon from '@/components/icons/material/BlockRounded';
import LinkRoundedIcon from '@/components/icons/material/LinkRounded';
import PersonOutlineRoundedIcon from '@/components/icons/material/PersonOutlineRounded';
import PersonAddAlt1OutlinedIcon from '@/components/icons/material/PersonAddAlt1Outlined';
import PersonRemoveOutlinedIcon from '@/components/icons/material/PersonRemoveOutlined';
import { PriorityBars } from '@/components/ui/PriorityBars';
import { SupportMenuButton } from '@/features/support-tickets/components/SupportMenuButton';
import './customerDesk.css';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import {
  CUSTOMER_TICKET_PRIORITIES,
  CUSTOMER_TICKET_STATUSES,
  type CustomerDeskTicketDetail,
  type CustomerTicketCustomer,
  type CustomerTicketPriority,
  type CustomerTicketStatus,
  type CustomerTicketAttachment,
  type CustomerTicketAttachmentPolicy,
  type Theme,
} from '../types';
import { deskTicketKey, deskTicketLabel } from '../utils/ticketLinks';
import { deskText, formatDateTime, formatRelative, type TeamMemberOption } from '../utils/deskModel';
import { EmptyPanel, IconButton, InitialsAvatar } from './DeskPrimitives';
import { TicketConversation } from './TicketConversation';
import { TicketComposer } from './TicketComposer';

export interface TicketWorkspaceProps {
  theme: Theme;
  locale: string;
  ticket: CustomerDeskTicketDetail | null;
  loading: boolean;
  error: boolean;
  members: TeamMemberOption[];
  currentUserId: number | null;
  member: (userId?: number | null) => TeamMemberOption | undefined;
  updating: boolean;
  onBack: () => void;
  onRetry: () => void;
  onStatus: (status: CustomerTicketStatus) => void;
  onPriority: (priority: CustomerTicketPriority) => void;
  onAssign: (userId: number | null) => void;
  onReply: (body: string, status: CustomerTicketStatus, attachmentKeys: string[]) => Promise<boolean>;
  onNote: (body: string, attachmentKeys: string[]) => Promise<boolean>;
  attachmentPolicy: CustomerTicketAttachmentPolicy | null;
  uploadAttachment: (file: File) => Promise<CustomerTicketAttachment>;
  removeAttachment: (key: string) => Promise<void>;
  onDownloadAttachment: (attachment: CustomerTicketAttachment) => Promise<void>;
  onOpenCustomer: (customer: CustomerTicketCustomer) => void;
  onFilterCustomer: (customer: CustomerTicketCustomer) => void;
  onCopy: (value: string) => void;
}

function DetailRow({ theme, label, children }: { theme: Theme; label: string; children: React.ReactNode }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 py-1.5 text-[13px]">
      <dt className={workspace.textMuted}>{label}</dt>
      <dd className={clsx('min-w-0 break-words font-medium', workspace.textPrimary)}>{children}</dd>
    </div>
  );
}

export function TicketWorkspace(props: TicketWorkspaceProps) {
  const { theme, locale, ticket } = props;
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => deskText(locale, key, params);
  const scrollRef = React.useRef<HTMLDivElement | null>(null);

  React.useLayoutEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [ticket?.id, ticket?.messages.length]);

  if (props.loading && !ticket) {
    return (
      <section className={clsx('flex min-h-0 flex-1 items-center justify-center', workspace.pageBg)} aria-busy="true">
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-400 border-t-transparent motion-reduce:animate-none" />
      </section>
    );
  }

  if (props.error && !ticket) {
    return (
      <section className={clsx('flex min-h-0 flex-1 items-center justify-center', workspace.pageBg)}>
        <EmptyPanel
          theme={theme}
          title={t('loadFailed')}
          action={
            <EnterpriseButton theme={theme} size="compact" onClick={props.onRetry}>
              {t('retry')}
            </EnterpriseButton>
          }
        />
      </section>
    );
  }

  if (!ticket) {
    return (
      <section className={clsx('hidden min-h-0 flex-1 items-center justify-center lg:flex', workspace.pageBg)}>
        <EmptyPanel
          theme={theme}
          icon={<ForumOutlinedIcon sx={{ fontSize: 22 }} />}
          title={t('selectTicketTitle')}
          description={t('selectTicketHint')}
        />
      </section>
    );
  }

  const customer = ticket.customer ?? null;
  const assignee = props.member(ticket.assignedUserId);
  const assignedElsewhere = ticket.assignedUserId && !assignee;

  return (
    <section aria-label={ticket.subject} className={clsx('flex min-h-0 min-w-0 flex-1', workspace.pageBg)}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className={clsx('border-b px-4 py-3 sm:px-5', workspace.border, workspace.pageAltBg)}>
          <div className="flex items-start gap-2">
            <IconButton theme={theme} label={t('back')} onClick={props.onBack} className="-ml-1 lg:hidden">
              <ArrowBackRoundedIcon sx={{ fontSize: 18 }} />
            </IconButton>
            <div className="min-w-0 flex-1">
              <div className={clsx('flex flex-wrap items-center gap-x-2 gap-y-1 text-xs', workspace.textMuted)}>
                <span className="font-mono font-semibold">{deskTicketLabel(ticket)}</span>
                <span>·</span>
                {customer ? (
                  <button
                    type="button"
                    onClick={() => props.onOpenCustomer(customer)}
                    className="truncate font-medium text-blue-600 hover:underline dark:text-blue-300"
                  >
                    {customer.companyName}
                  </button>
                ) : null}
                <span>·</span>
                <span title={formatDateTime(locale, ticket.createdAt)}>
                  {t('openedAt')}: {formatRelative(locale, ticket.createdAt)}
                </span>
              </div>
              <h2 className={clsx('mt-1 break-words text-lg font-semibold leading-snug', workspace.textPrimary)}>
                {ticket.subject}
              </h2>
            </div>
            <IconButton
              theme={theme}
              label={t('copyTicketLink')}
              onClick={() =>
                props.onCopy(`${window.location.origin}/crm/customer-ticket-reporting?ticket=${deskTicketKey(ticket)}`)
              }
            >
              <LinkRoundedIcon sx={{ fontSize: 18 }} />
            </IconButton>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-2">
            <SupportMenuButton
              disabled={props.updating}
              ariaLabel={t('changeStatus', { value: t(`status_${ticket.status}`) })}
              className="cd-chip"
              label={
                <span className="cd-status" data-status={ticket.status}>
                  {t(`status_${ticket.status}`)}
                </span>
              }
              items={CUSTOMER_TICKET_STATUSES.map(status => ({
                key: status,
                label: (
                  <span className="cd-status" data-status={status}>
                    {t(`status_${status}`)}
                  </span>
                ),
                checked: status === ticket.status,
                onSelect: () => props.onStatus(status),
              }))}
            />
            <SupportMenuButton
              disabled={props.updating}
              ariaLabel={t('changePriority', { value: t(`priority_${ticket.priority}`) })}
              className="cd-chip"
              label={
                <span className="cd-priority" data-priority={ticket.priority}>
                  <PriorityBars priority={ticket.priority} />
                  {t(`priority_${ticket.priority}`)}
                </span>
              }
              items={CUSTOMER_TICKET_PRIORITIES.map(priority => ({
                key: priority,
                label: (
                  <span className="cd-priority" data-priority={priority}>
                    <PriorityBars priority={priority} />
                    {t(`priority_${priority}`)}
                  </span>
                ),
                checked: priority === ticket.priority,
                onSelect: () => props.onPriority(priority),
              }))}
            />
            <SupportMenuButton
              disabled={props.updating}
              ariaLabel={t('changeAssignee', { value: assignee?.name ?? t('unassigned') })}
              className="cd-chip"
              label={
                assignee ? (
                  <span className="cd-assignee">
                    <InitialsAvatar name={assignee.name} size="xs" />
                    {assignee.name}
                  </span>
                ) : (
                  <span className="cd-assignee" data-unassigned="">
                    <PersonOutlineRoundedIcon sx={{ fontSize: 17 }} />
                    {assignedElsewhere ? t('unknownUser', { id: ticket.assignedUserId ?? 0 }) : t('unassigned')}
                  </span>
                )
              }
              items={[
                ...(props.currentUserId && ticket.assignedUserId !== props.currentUserId
                  ? [
                      {
                        key: 'me',
                        label: (
                          <span className="cd-assignee">
                            <PersonAddAlt1OutlinedIcon sx={{ fontSize: 16 }} />
                            {t('assignToMe')}
                          </span>
                        ),
                        onSelect: () => props.onAssign(props.currentUserId),
                      },
                    ]
                  : []),
                ...props.members.map(option => ({
                  key: `user-${option.userId}`,
                  label: (
                    <span className="cd-assignee">
                      <InitialsAvatar name={option.name} size="xs" />
                      {option.userId === props.currentUserId ? `${option.name} (${t('you')})` : option.name}
                    </span>
                  ),
                  checked: option.userId === ticket.assignedUserId,
                  onSelect: () => props.onAssign(option.userId),
                })),
                ...(ticket.assignedUserId
                  ? [
                      {
                        key: 'none',
                        label: (
                          <span className="cd-assignee">
                            <PersonRemoveOutlinedIcon sx={{ fontSize: 16 }} />
                            {t('removeAssignee')}
                          </span>
                        ),
                        onSelect: () => props.onAssign(null),
                      },
                    ]
                  : []),
              ]}
            />
            <span className="cd-meta-sep mx-1.5 hidden sm:block" aria-hidden="true" />
            <span
              className="cd-meta-item"
              title={formatDateTime(locale, ticket.lastMessageAt || ticket.updatedAt || ticket.createdAt)}
            >
              {t('lastActivity')}:{' '}
              {formatRelative(locale, ticket.lastMessageAt || ticket.updatedAt || ticket.createdAt)}
            </span>
          </div>
          {customer && !customer.isActive ? (
            <div
              className={clsx(
                'mt-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs',
                theme === 'dark'
                  ? 'border-slate-700 bg-slate-900 text-slate-300'
                  : 'border-slate-200 bg-slate-50 text-slate-600',
              )}
            >
              <BlockRoundedIcon aria-hidden="true" sx={{ fontSize: 15 }} />
              <span>
                <strong>{t('inactiveCustomer')}.</strong> {t('inactiveCustomerHint')}
              </span>
            </div>
          ) : null}
        </header>

        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          {ticket.messages.length ? (
            <TicketConversation
              theme={theme}
              locale={locale}
              messages={ticket.messages}
              currentUserId={props.currentUserId}
              member={props.member}
              onDownloadAttachment={props.onDownloadAttachment}
            />
          ) : (
            <p className={clsx('whitespace-pre-wrap text-sm leading-6', workspace.textBodyMuted)}>
              {ticket.description}
            </p>
          )}
        </div>

        <div className={workspace.pageAltBg}>
          <TicketComposer
            theme={theme}
            locale={locale}
            ticketId={ticket.id}
            onReply={props.onReply}
            onNote={props.onNote}
            attachmentPolicy={props.attachmentPolicy}
            uploadAttachment={props.uploadAttachment}
            removeAttachment={props.removeAttachment}
          />
        </div>
      </div>

      <aside
        className={clsx(
          'hidden w-[300px] shrink-0 overflow-y-auto border-l px-5 py-4 xl:block',
          workspace.border,
          workspace.pageAltBg,
        )}
        aria-label={t('customerPanel')}
      >
        {customer ? (
          <section>
            <p className={clsx('text-[11px] font-semibold uppercase tracking-[0.14em]', workspace.textMuted)}>
              {t('customerPanel')}
            </p>
            <div className="mt-3 flex items-center gap-3">
              <InitialsAvatar name={customer.companyName} square size="md" />
              <div className="min-w-0">
                <p className={clsx('truncate text-sm font-semibold', workspace.textPrimary)}>{customer.companyName}</p>
                <p className={clsx('truncate text-xs', workspace.textSecondary)}>{customer.contactName}</p>
              </div>
            </div>
            <dl className={clsx('mt-3 border-t pt-2', workspace.border)}>
              <DetailRow theme={theme} label={t('email')}>
                <span className="flex min-w-0 items-center gap-1">
                  <a
                    href={`mailto:${customer.contactEmail}`}
                    className="truncate text-blue-600 hover:underline dark:text-blue-300"
                  >
                    {customer.contactEmail}
                  </a>
                  <IconButton
                    theme={theme}
                    label={t('copyEmail')}
                    onClick={() => props.onCopy(customer.contactEmail)}
                    className="h-6 w-6 shrink-0"
                  >
                    <ContentCopyRoundedIcon sx={{ fontSize: 13 }} />
                  </IconButton>
                </span>
              </DetailRow>
              {customer.contactPhone ? (
                <DetailRow theme={theme} label={t('phone')}>
                  {customer.contactPhone}
                </DetailRow>
              ) : null}
              <DetailRow theme={theme} label={t('openTickets')}>
                {customer.openTicketCount} / {customer.totalTicketCount}
              </DetailRow>
              {customer.notes ? (
                <DetailRow theme={theme} label={t('notes')}>
                  <span className="whitespace-pre-wrap font-normal">{customer.notes}</span>
                </DetailRow>
              ) : null}
            </dl>
            <div className="mt-3 flex flex-col gap-2">
              <EnterpriseButton theme={theme} size="compact" onClick={() => props.onFilterCustomer(customer)}>
                {t('customerTickets')}
              </EnterpriseButton>
              <EnterpriseButton
                theme={theme}
                size="compact"
                variant="ghost"
                onClick={() => props.onOpenCustomer(customer)}
              >
                {t('openCustomer')}
              </EnterpriseButton>
            </div>
          </section>
        ) : null}

        <section className={clsx('mt-6 border-t pt-4', workspace.border)}>
          <p className={clsx('text-[11px] font-semibold uppercase tracking-[0.14em]', workspace.textMuted)}>
            {t('ticketPanel')}
          </p>
          <dl className="mt-2">
            <DetailRow theme={theme} label={t('assignee')}>
              {assignee ? (
                <span className="flex min-w-0 items-center gap-2">
                  <InitialsAvatar name={assignee.name} size="xs" />
                  <span className="truncate">{assignee.name}</span>
                </span>
              ) : (
                t('unassigned')
              )}
            </DetailRow>
            <DetailRow theme={theme} label={t('createdAt')}>
              {formatDateTime(locale, ticket.createdAt)}
            </DetailRow>
            <DetailRow theme={theme} label={t('lastActivity')}>
              {formatDateTime(locale, ticket.lastMessageAt || ticket.updatedAt || ticket.createdAt)}
            </DetailRow>
            <DetailRow theme={theme} label={t('conversation')}>
              {t('messagesCount', { count: ticket.messages.filter(message => message.senderType !== 'system').length })}
            </DetailRow>
          </dl>
        </section>
      </aside>
    </section>
  );
}
