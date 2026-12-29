import React from 'react';
import clsx from 'clsx';
import { useSearchParams } from 'react-router-dom';
import RefreshRoundedIcon from '@/components/icons/material/RefreshRounded';
import PersonAddAlt1OutlinedIcon from '@/components/icons/material/PersonAddAlt1Outlined';
import { PageHeader, PageTabs } from '@/components/layout/EnterpriseShell';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import { CustomerFormModal } from '../components/CustomerFormModal';
import { DeskCustomers } from '../components/DeskCustomers';
import { DeskViewNav, DeskViewSelect } from '../components/DeskViews';
import { TicketList } from '../components/TicketList';
import { TicketWorkspace } from '../components/TicketWorkspace';
import { useDeskCustomers } from '../hooks/useDeskCustomers';
import { useDeskInbox } from '../hooks/useDeskInbox';
import { useDeskNotices, type DeskContext } from '../hooks/useDeskNotices';
import { useDeskPolling } from '../hooks/useDeskPolling';
import { useDeskResources } from '../hooks/useDeskResources';
import { useDeskTicket } from '../hooks/useDeskTicket';
import { useDeskTicketActions } from '../hooks/useDeskTicketActions';
import { useDeskTicketParam } from '../hooks/useDeskTicketParam';
import type { CustomerTicketCustomer, Theme } from '../types';
import { deskText } from '../utils/deskModel';
import { normalizeTicketKey } from '../utils/ticketLinks';

type Tab = 'inbox' | 'customers';

const CLOSED_CUSTOMER_FORM = { open: false, customer: null };

function TabLabel({ theme, text, count }: { theme: Theme; text: string; count: number | undefined }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <>
      {text}
      {count !== undefined ? (
        <span className={clsx('ml-1 rounded-md px-1.5 text-[11px] font-semibold tabular-nums', workspace.badge)}>
          {count}
        </span>
      ) : null}
    </>
  );
}

export default function CustomerDeskPage() {
  const { currentProductId, currentProduct } = useProduct();
  const { user } = useAuth();
  const { theme } = useTheme();
  const { locale } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string) => deskText(locale, key);
  const [searchParams] = useSearchParams();
  const ticketParam = normalizeTicketKey(searchParams.get('ticket'));

  const scope = useWorkspaceAsyncScope();
  const productId = currentProductId ?? null;
  const currentUserId = user?.userId ?? null;
  const [tab, setTab] = React.useState<Tab>('inbox');
  const [customerForm, setCustomerForm] = React.useState<{ open: boolean; customer: CustomerTicketCustomer | null }>(
    CLOSED_CUSTOMER_FORM,
  );
  React.useLayoutEffect(() => {
    setCustomerForm(CLOSED_CUSTOMER_FORM);
  }, [scope.key, scope.enabled]);

  // Each hook resets its own state when the user, account or product changes. Their order is the order of requests.
  const notices = useDeskNotices(scope, locale);
  const desk: DeskContext = { productId, scope, locale, notices };
  const inbox = useDeskInbox(desk, ticketParam ? 'all' : 'open');
  const { summary } = inbox;
  const ticket = useDeskTicket(desk, inbox);
  const resources = useDeskResources(desk);
  const directory = useDeskCustomers(desk, {
    active: tab === 'customers',
    loadSummary: inbox.loadSummary,
    onCustomerChanged: customer =>
      ticket.setDetail(current =>
        current && current.customerId === customer.id
          ? { ...current, customer: { ...current.customer, ...customer } }
          : current,
      ),
  });
  const writeTicketParam = useDeskTicketParam(desk, ticketParam, ticketId => {
    setTab('inbox');
    ticket.setSelectedId(ticketId);
  });
  const actions = useDeskTicketActions(desk, inbox, ticket, resources.attachmentPolicy);
  useDeskPolling(scope, () => {
    if (tab !== 'inbox') return;
    void inbox.loadSummary();
    void inbox.loadList('silent');
    if (ticket.selectedId) void ticket.load(ticket.selectedId, true);
  });

  if (!productId) return null;

  const selectTicket = (next: { id: number; reference?: string | null } | null) => {
    ticket.setSelectedId(next?.id ?? null);
    writeTicketParam(next);
  };
  const openCustomer = (customer: CustomerTicketCustomer) => {
    setTab('customers');
    directory.setSelectedId(customer.id);
  };
  const filterByCustomer = (customer: CustomerTicketCustomer) => {
    setTab('inbox');
    inbox.setCustomerFilter({ id: customer.id, name: customer.companyName });
    inbox.setView('all');
  };
  const refreshAll = () => {
    void inbox.loadSummary();
    if (tab === 'customers') {
      void directory.load();
      return;
    }
    void inbox.loadList('replace');
    if (ticket.selectedId) void ticket.load(ticket.selectedId, true);
  };
  const viewProps = { theme, locale, view: inbox.view, summary, onChange: inbox.setView };

  return (
    <div className={clsx('flex h-full min-h-0 flex-col', workspace.pageBg)}>
      <div aria-live="polite" className="sr-only">
        {notices.liveMessage}
      </div>
      <div className="px-4 sm:px-6">
        <PageHeader
          theme={theme}
          flush
          title={t('title')}
          description={t('subtitle')}
          breadcrumb={[currentProduct || 'Workspace', t('title')]}
          actions={
            <>
              <EnterpriseButton theme={theme} size="compact" onClick={refreshAll}>
                <RefreshRoundedIcon sx={{ fontSize: 16 }} />
                {t('refresh')}
              </EnterpriseButton>
              <EnterpriseButton
                theme={theme}
                size="compact"
                variant="primary"
                onClick={() => setCustomerForm({ open: true, customer: null })}
              >
                <PersonAddAlt1OutlinedIcon sx={{ fontSize: 16 }} />
                {t('addCustomer')}
              </EnterpriseButton>
            </>
          }
        />
      </div>
      <PageTabs
        theme={theme}
        tabs={[
          {
            id: 'inbox',
            label: <TabLabel theme={theme} text={t('tabInbox')} count={summary?.open} />,
          },
          {
            id: 'customers',
            label: <TabLabel theme={theme} text={t('tabCustomers')} count={summary?.customers} />,
          },
        ]}
        activeId={tab}
        onChange={id => setTab(id as Tab)}
        panelId="customer-desk-panel"
        ariaLabel={t('title')}
        className="px-4 sm:px-6"
        flush
      />

      <div id="customer-desk-panel" role="tabpanel" className="flex min-h-0 flex-1">
        {tab === 'inbox' ? (
          <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[220px_360px_minmax(0,1fr)]">
            <DeskViewNav {...viewProps} />

            <div className={clsx('flex min-h-0 flex-col', ticket.selectedId && 'hidden lg:flex')}>
              <div className={clsx('border-b px-4 py-2 xl:hidden', workspace.border, workspace.pageAltBg)}>
                <DeskViewSelect {...viewProps} />
              </div>
              <TicketList
                theme={theme}
                locale={locale}
                title={t(`view_${inbox.view}`)}
                items={inbox.items}
                total={inbox.total}
                loading={inbox.loading}
                loadingMore={inbox.loadingMore}
                error={inbox.failed}
                selectedId={ticket.selectedId}
                search={inbox.search}
                priority={inbox.priority}
                sort={inbox.sort}
                customerFilter={inbox.customerFilter}
                member={resources.member}
                onSearch={inbox.setSearch}
                onPriority={inbox.setPriority}
                onSort={inbox.setSort}
                onClearCustomer={() => inbox.setCustomerFilter(null)}
                onSelect={selectTicket}
                onLoadMore={() => void inbox.loadList('append')}
                onRetry={() => void inbox.loadList('replace')}
              />
            </div>

            <div className={clsx('min-h-0 min-w-0', ticket.selectedId ? 'flex' : 'hidden lg:flex')}>
              <TicketWorkspace
                theme={theme}
                locale={locale}
                ticket={ticket.detail && ticket.detail.id === ticket.selectedId ? ticket.detail : null}
                loading={ticket.loading}
                error={ticket.failed}
                members={resources.members}
                currentUserId={currentUserId}
                member={resources.member}
                updating={actions.updating}
                onBack={() => selectTicket(null)}
                onRetry={() => {
                  if (ticket.selectedId) void ticket.load(ticket.selectedId);
                }}
                onStatus={status => void actions.update({ status })}
                onPriority={next => void actions.update({ priority: next })}
                onAssign={userId => void actions.assign(userId)}
                onReply={actions.reply}
                onNote={actions.addNote}
                attachmentPolicy={resources.attachmentPolicy}
                uploadAttachment={actions.uploadAttachment}
                removeAttachment={actions.removeAttachment}
                onDownloadAttachment={actions.downloadAttachment}
                onOpenCustomer={openCustomer}
                onFilterCustomer={filterByCustomer}
                onCopy={value => void notices.copy(value)}
              />
            </div>
          </div>
        ) : (
          <DeskCustomers
            theme={theme}
            locale={locale}
            customers={directory.customers}
            loading={directory.loading}
            error={directory.failed}
            selectedId={directory.selectedId}
            portalLink={directory.portalLink}
            onSelect={directory.setSelectedId}
            onRetry={directory.retry}
            onCreate={() => setCustomerForm({ open: true, customer: null })}
            onEdit={customer => setCustomerForm({ open: true, customer })}
            onViewTickets={filterByCustomer}
            onGenerateLink={directory.generateLink}
            onEmailLink={directory.emailLink}
            onToggleActive={directory.setActive}
            onCopy={value => void notices.copy(value)}
          />
        )}
      </div>

      <CustomerFormModal
        theme={theme}
        locale={locale}
        open={customerForm.open}
        customer={customerForm.customer}
        onClose={() => setCustomerForm(CLOSED_CUSTOMER_FORM)}
        onCreate={directory.create}
        onUpdate={directory.update}
        onCopy={value => void notices.copy(value)}
      />
    </div>
  );
}
