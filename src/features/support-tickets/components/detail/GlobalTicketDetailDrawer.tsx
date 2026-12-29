import React from 'react';
import { matchPath, useLocation, useNavigate } from 'react-router-dom';
import GlobalObjectDrawerShell from '@/components/ui/GlobalObjectDrawerShell';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import {
  DeliveryDrawerSignals,
  type DeliveryDrawerContext,
} from '@/features/delivery-control/components/DeliveryDrawerSignals';
import DeliveryFollowups from '@/features/delivery-control/components/DeliveryFollowups';
import { useDepartmentNameResolver } from '../../hooks/useDepartmentNameResolver';
import { useTicketDrawer, useTicketDrawerSelection } from '../../hooks/useTicketDrawer';
import {
  TicketDrawerLinkedTasks,
  TicketDrawerOverview,
  TicketDrawerQuickActions,
  TicketDrawerResponses,
  TicketStatusBadges,
} from './TicketDrawerSections';

/** Accepts "12" as well as a prefixed key such as "SUP-12". */
function parseTicketIdParam(value: string | null): number | null {
  const ticketId = Number(value?.match(/\d+/)?.[0]);
  return Number.isFinite(ticketId) && ticketId > 0 ? ticketId : null;
}

/** A link may name another workspace; an invalid one shows nothing rather than a ticket of the current one. */
function linkedProductId(params: URLSearchParams, selectedProductId: number | null): number | null {
  const linked = params.get('productId');
  if (linked === null) return selectedProductId;
  const productId = Number(linked);
  return Number.isSafeInteger(productId) && productId > 0 ? productId : null;
}

/** Shows the ticket named by `?ticketId=` on top of any page except the support workspace itself. */
export default function GlobalTicketDetailDrawer() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { currentProductId: selectedProductId, validationRevision } = useProduct();
  const { theme } = useTheme();
  const { dateLocale, t } = useI18n();
  const workspace = getWorkspaceStyles(theme);

  const params = new URLSearchParams(location.search);
  const productId = linkedProductId(params, selectedProductId);
  const onSupportPage = matchPath('/crm/support-tickets/:ticketId?', location.pathname) !== null;
  const ticketId = onSupportPage ? null : parseTicketIdParam(params.get('ticketId'));

  const selection = useTicketDrawerSelection({ ticketId, productId, selectedProductId, validationRevision });
  const departmentName = useDepartmentNameResolver(productId, Boolean(ticketId && user?.userId), selection.key);
  const drawer = useTicketDrawer(selection);
  const { ticket, loading, error } = drawer;

  const closeDrawer = React.useCallback(() => {
    const next = new URLSearchParams(location.search);
    next.delete('ticketId');
    next.delete('ticketDrawer');
    next.delete('deliveryAction');
    const search = next.toString();
    navigate({ pathname: location.pathname, search: search ? `?${search}` : '' }, { replace: true });
  }, [location.pathname, location.search, navigate]);

  if (!ticketId) return null;

  const openFullTicketPage = () => {
    if (ticket) navigate(`/crm/support-tickets?ticketId=${ticketId}`);
  };
  const openLinkedTask = (taskId: number) => {
    const next = new URLSearchParams(location.search);
    next.delete('ticketId');
    next.delete('ticketDrawer');
    next.set('taskId', String(taskId));
    next.set('taskDrawer', '1');
    navigate({ pathname: location.pathname, search: `?${next.toString()}` });
  };

  const fromDelivery = location.pathname === '/crm/delivery-control';
  const context = (location.state as { deliveryContext?: DeliveryDrawerContext } | null)?.deliveryContext;
  // Router state survives navigation, so it only counts when it still describes this ticket.
  const delivery =
    fromDelivery &&
    ticket &&
    context?.productId === productId &&
    context.validationRevision === validationRevision &&
    context.item.id === ticket.id &&
    context.item.workType === 'Ticket'
      ? context
      : null;

  const renderContent = () => {
    if (loading)
      return (
        <div className="flex h-full min-h-[320px] items-center justify-center">
          <div className={`rounded-xl border px-4 py-3 text-sm font-semibold ${workspace.modal}`}>
            {t('supportTickets.drawer.loading')}
          </div>
        </div>
      );
    if (error)
      return (
        <div className="rounded-xl border px-4 py-4 border-red-200 bg-red-50 text-red-700 dark:border-red-500/25 dark:bg-red-950/25 dark:text-red-200">
          <p className="text-sm font-semibold">{error}</p>
          <p className="mt-1 text-xs opacity-80">{t('supportTickets.drawer.emptyEndpoint')}</p>
        </div>
      );
    if (!ticket) return null;
    return (
      <div className="space-y-4">
        {fromDelivery && <DeliveryDrawerSignals item={delivery?.item} theme={theme} />}
        <DeliveryFollowups
          productId={productId}
          workType="Ticket"
          workId={ticket.id}
          userId={user?.userId}
          enabled={fromDelivery ? (delivery?.followUps ?? false) : undefined}
          locale={dateLocale.startsWith('tr') ? 'tr' : 'en'}
          theme={theme}
        />
        <TicketDrawerOverview ticket={ticket} workspace={workspace} departmentName={departmentName} />
        <TicketDrawerQuickActions
          ticket={ticket}
          workspace={workspace}
          drawer={drawer}
          focusReply={params.get('deliveryAction') === 'comment'}
        />
        <TicketDrawerLinkedTasks ticket={ticket} workspace={workspace} onOpenTask={openLinkedTask} />
        <TicketDrawerResponses ticket={ticket} workspace={workspace} />
      </div>
    );
  };

  return (
    <GlobalObjectDrawerShell
      theme={theme}
      open
      onClose={closeDrawer}
      eyebrow={t('supportTickets.drawer.eyebrow')}
      title={ticket?.title || t('supportTickets.drawer.titleFallback', { id: ticketId })}
      subtitle={t('supportTickets.drawer.subtitle', { id: ticketId })}
      badges={ticket ? <TicketStatusBadges ticket={ticket} /> : null}
      actions={
        <button
          type="button"
          onClick={openFullTicketPage}
          disabled={!ticket || loading}
          className={`rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50 ${workspace.buttonSecondary}`}
        >
          {t('supportTickets.drawer.openFullPage')}
        </button>
      }
    >
      <div>{renderContent()}</div>
    </GlobalObjectDrawerShell>
  );
}
