import React from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { SupportTickets } from './routeConfig';
import { useProduct } from '@/context/ProductContext';
import { useI18n } from '@/context/LanguageContext';
import { parseEntityId } from '@/hooks/useDirectoryNavigation';
import EnterpriseState from '@/components/feedback/EnterpriseState';

export default function SupportTicketsRoute() {
  const { ticketId } = useParams();
  const [params] = useSearchParams();
  const { products, currentProductId, setCurrentProduct, isLoading } = useProduct();
  const { t } = useI18n();
  const workspaceValue = params.get('workspace');
  const workspaceId = workspaceValue ? parseEntityId(workspaceValue) : currentProductId;
  const product = products.find(item => item.id === workspaceId);
  React.useEffect(() => {
    if (!isLoading && workspaceValue && product && workspaceId !== currentProductId) setCurrentProduct(product.id);
  }, [isLoading, workspaceValue, product, workspaceId, currentProductId, setCurrentProduct]);
  if (workspaceValue && (!workspaceId || isLoading || !product || workspaceId !== currentProductId)) {
    return (
      <div className="p-4 sm:p-6">
        <Link to="/crm/support-tickets" className="ticket-back">
          ← {t('supportWorkspace.back')}
        </Link>
        <EnterpriseState
          variant={isLoading || product ? 'loading' : 'error'}
          title={t(isLoading || product ? 'enterpriseUi.detail.loading' : 'enterpriseUi.detail.forbidden')}
        />
      </div>
    );
  }
  const legacyId = params.get('ticketId');
  if (!ticketId && legacyId) {
    const next = new URLSearchParams(params);
    next.delete('ticketId');
    next.delete('ticketDrawer');
    return (
      <Navigate
        replace
        to={`/crm/support-tickets/${parseEntityId(legacyId.replace(/^SUP-/i, '')) || 'invalid'}?${next}`}
      />
    );
  }
  return <SupportTickets />;
}
