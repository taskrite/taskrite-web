import React from 'react';
import { useLatestRequest } from '@/hooks/useAsyncScope';
import {
  createCustomerTicketCustomer,
  fetchCustomerDeskCustomers,
  generateCustomerPortalLink,
  sendCustomerPortalLinkEmail,
  setCustomerTicketCustomerActive,
  updateCustomerTicketCustomer,
} from '../api/customerTicketing';
import type { CustomerCreateResult } from '../components/CustomerFormModal';
import type { CustomerFormPayload, CustomerTicketCustomer } from '../types';
import { deskText } from '../utils/deskModel';
import { buildCustomerPortalUrl } from '../utils/ticketLinks';
import type { DeskContext } from './useDeskNotices';

/** Customer accounts of the desk and their portal links. The list loads when its tab is first opened. */
export function useDeskCustomers(
  { productId, scope, locale, notices }: DeskContext,
  {
    active,
    loadSummary,
    onCustomerChanged,
  }: {
    active: boolean;
    loadSummary: () => Promise<void>;
    onCustomerChanged: (customer: CustomerTicketCustomer) => void;
  },
) {
  const { notifyError } = notices;
  const requests = useLatestRequest(scope);
  const [customers, setCustomers] = React.useState<CustomerTicketCustomer[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);
  const [selectedId, setSelectedId] = React.useState<number | null>(null);
  const [portalLink, setPortalLink] = React.useState<{ customerId: number; url: string } | null>(null);

  React.useLayoutEffect(() => {
    setCustomers([]);
    setLoaded(false);
    setFailed(false);
    setSelectedId(null);
    setPortalLink(null);
  }, [scope.key, scope.enabled]);

  const load = React.useCallback(async () => {
    if (!productId || !scope.enabled) return;
    const request = requests.begin();
    setLoading(true);
    try {
      const data = await fetchCustomerDeskCustomers(productId, '', request.signal);
      if (!request.isCurrent()) return;
      setCustomers(data);
      setLoaded(true);
      setFailed(false);
    } catch (error) {
      if (!request.isCurrent()) return;
      setFailed(true);
      notifyError(error);
    } finally {
      if (request.isCurrent()) setLoading(false);
    }
  }, [notifyError, productId, requests, scope.enabled]);

  React.useEffect(() => {
    if (active && !loaded && !loading && !failed) void load();
  }, [active, failed, load, loaded, loading]);

  const retry = () => {
    setFailed(false);
    void load();
  };

  const applyCustomer = (customer: CustomerTicketCustomer) => {
    setCustomers(current =>
      current.some(item => item.id === customer.id)
        ? current.map(item => (item.id === customer.id ? { ...item, ...customer } : item))
        : [customer, ...current],
    );
    onCustomerChanged(customer);
  };

  const create = async (payload: CustomerFormPayload, sendEmail: boolean): Promise<CustomerCreateResult | null> => {
    if (!productId) return null;
    const ownsScope = scope.capture();
    try {
      const created = await createCustomerTicketCustomer(productId, payload);
      if (!ownsScope()) return null;
      const portalUrl = buildCustomerPortalUrl(created.accessKey);
      let emailStatus: CustomerCreateResult['emailStatus'] = 'skipped';
      if (sendEmail) {
        try {
          await sendCustomerPortalLinkEmail(productId, created.customer.id, { portalUrl });
          emailStatus = 'sent';
        } catch {
          emailStatus = 'failed';
        }
      }
      if (!ownsScope()) return null;
      setPortalLink({ customerId: created.customer.id, url: portalUrl });
      setSelectedId(created.customer.id);
      void load();
      void loadSummary();
      notices.setLiveMessage(deskText(locale, 'customerCreatedTitle'));
      return { portalUrl, email: payload.contactEmail, emailStatus };
    } catch (error) {
      if (ownsScope()) notifyError(error);
      return null;
    }
  };

  const update = async (customerId: number, payload: CustomerFormPayload) => {
    if (!productId) return false;
    const ownsScope = scope.capture();
    try {
      const updated = await updateCustomerTicketCustomer(productId, customerId, payload);
      if (!ownsScope()) return false;
      applyCustomer(updated);
      notices.announce(deskText(locale, 'customerSaved'));
      return true;
    } catch (error) {
      if (ownsScope()) notifyError(error);
      return false;
    }
  };

  const generateLink = async (customer: CustomerTicketCustomer) => {
    if (!productId) return;
    const ownsScope = scope.capture();
    const data = await generateCustomerPortalLink(productId, customer.id);
    if (!ownsScope()) return;
    setPortalLink({ customerId: customer.id, url: buildCustomerPortalUrl(data.accessKey) });
    notices.announce(deskText(locale, 'linkCreated'));
  };

  const emailLink = async (customer: CustomerTicketCustomer, url: string) => {
    if (!productId) return;
    const ownsScope = scope.capture();
    try {
      const sent = await sendCustomerPortalLinkEmail(productId, customer.id, { portalUrl: url });
      if (ownsScope())
        notices.announce(deskText(locale, 'linkEmailed', { email: sent.contactEmail || customer.contactEmail }));
    } catch (error) {
      if (ownsScope()) notifyError(error);
    }
  };

  const setActive = async (customer: CustomerTicketCustomer, isActive: boolean) => {
    if (!productId) return;
    const ownsScope = scope.capture();
    try {
      const updated = await setCustomerTicketCustomerActive(productId, customer.id, isActive);
      if (!ownsScope()) return;
      applyCustomer(updated);
      if (!isActive && portalLink?.customerId === customer.id) setPortalLink(null);
      notices.announce(deskText(locale, isActive ? 'customerActivated' : 'customerDeactivated'));
      void loadSummary();
    } catch (error) {
      if (ownsScope()) notifyError(error);
      // Deactivation runs in a confirmation dialog, which has to know that it failed.
      if (!isActive) throw error;
    }
  };

  return {
    customers,
    loading: loading && !loaded,
    failed: failed && !loaded,
    selectedId,
    setSelectedId,
    portalLink,
    load,
    retry,
    create,
    update,
    generateLink,
    emailLink,
    setActive,
  };
}
