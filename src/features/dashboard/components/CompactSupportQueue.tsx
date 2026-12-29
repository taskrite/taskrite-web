import SupportAgentOutlinedIcon from '@/components/icons/material/SupportAgentOutlined';
import { PriorityBars } from '@/components/ui/PriorityBars';
import { getT, translateFor } from '@/i18n';
import type { DashboardData } from '../types';
import { isEmptySupportQueue } from '../utils/widgetContent';
import { formatDuration, formatNumber } from '../utils/metricFormat';
import { supportPriorityText, supportStatusText } from '../utils/supportText';
import { DashboardCard, DashboardEmpty } from './DashboardCard';
import type { WidgetProps } from './widgetProps';

const PRIORITY_RANKS: Record<string, number> = { critical: 4, high: 3, medium: 2, low: 1 };
const TALL_CARD_HEIGHT = 320;

function priorityRank(priority: string) {
  return PRIORITY_RANKS[priority.toLowerCase()] ?? 0;
}

type CompactSupportQueueProps = Pick<WidgetProps, 'locale' | 'copy' | 'data'> & {
  height: number;
  onOpenSupport: (id?: string) => void;
};

export function CompactSupportQueue({ locale, copy, data, onOpenSupport, height }: CompactSupportQueueProps) {
  const tr = locale === 'tr';
  const tickets = [...(data?.supportTickets ?? [])]
    .sort((left, right) => priorityRank(right.priority) - priorityRank(left.priority))
    .slice(0, height >= TALL_CARD_HEIGHT ? 8 : 3);
  const metrics = [
    {
      label: translateFor(tr, 'ui.dashboardVisualWidgets.open'),
      value: formatNumber(data?.openSupportTickets, locale),
    },
    {
      label: translateFor(tr, 'ui.dashboardVisualWidgets.critical'),
      value: formatNumber(data?.criticalTickets, locale),
      critical: !!data?.criticalTickets,
    },
    {
      label: translateFor(tr, 'ui.dashboardVisualWidgets.unassigned'),
      value: formatNumber(data?.attentionSummary?.unassignedTickets, locale),
    },
    {
      label: getT(locale)('dashboardEnterprise.kpi.firstResponse'),
      value:
        (data?.firstResponseObservationCount ?? 0) > 0
          ? formatDuration(data?.averageFirstResponseMinutes, locale)
          : '—',
    },
  ];
  return (
    <DashboardCard
      title={copy.supportQueue}
      icon={<SupportAgentOutlinedIcon />}
      action={
        <button type="button" className="de-text-action" onClick={() => onOpenSupport()}>
          {copy.open} <span aria-hidden="true">↗</span>
        </button>
      }
    >
      {isEmptySupportQueue(data) ? (
        <DashboardEmpty title={getT(locale)('dashboardEnterprise.emptySupport')} icon={<SupportAgentOutlinedIcon />} />
      ) : (
        <div className="de-support-content">
          <dl className="de-support-metrics">
            {metrics.map(item => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd data-critical={item.critical ?? false}>{item.value}</dd>
              </div>
            ))}
          </dl>
          {tickets.length ? (
            <div className="de-ticket-list">
              {tickets.map(ticket => (
                <TicketRow key={ticket.id} ticket={ticket} locale={locale} onOpen={() => onOpenSupport(ticket.id)} />
              ))}
            </div>
          ) : (
            <p className="de-inline-empty">{translateFor(tr, 'ui.dashboardVisualWidgets.noInboundRequestsPeriod')}</p>
          )}
        </div>
      )}
    </DashboardCard>
  );
}

type TicketRowProps = {
  ticket: DashboardData['supportTickets'][number];
  locale: 'tr' | 'en';
  onOpen: () => void;
};

function TicketRow({ ticket, locale, onOpen }: TicketRowProps) {
  const number = `SUP-${String(ticket.id).replace(/^\D+-/, '')}`;
  const priority = ticket.priority.toLowerCase();
  return (
    <button type="button" onClick={onOpen}>
      <div>
        <span>{ticket.title}</span>
        <small>
          {[number, ticket.customerName, supportStatusText(locale, ticket.status)].filter(Boolean).join(' · ')}
        </small>
      </div>
      <span className="tr-priority de-priority-mark" data-priority={priority}>
        <PriorityBars priority={priority} size={12} />
        {supportPriorityText(locale, ticket.priority)}
      </span>
    </button>
  );
}
