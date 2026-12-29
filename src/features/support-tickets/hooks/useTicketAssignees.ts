import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { fetchDepartmentUsers } from '../api/supportTicketApi';
import type { DepartmentUser, SupportTicket } from '../types';

type Options = {
  productId: number | null;
  ticket: SupportTicket | null;
  /** A department name can only be resolved once the departments are loaded, so their arrival reloads the people. */
  departmentCount: number;
  getDepartmentIdFromValue: (value: unknown, fallbackName?: string) => number | null;
};

/** People of the receiving department: only they can be assigned to the ticket. */
export function useTicketAssignees({ productId, ticket, departmentCount, getDepartmentIdFromValue }: Options) {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const [people, setPeople] = React.useState<DepartmentUser[]>([]);
  const [loading, setLoading] = React.useState(false);

  const load = async (current: SupportTicket) => {
    const departmentId = getDepartmentIdFromValue(current.toDepartmentId, current.toDepartment);
    if (!productId || !departmentId) {
      setPeople([]);
      return;
    }
    try {
      setLoading(true);
      setPeople(await fetchDepartmentUsers(productId, departmentId));
    } catch (error) {
      console.error('Error fetching ticket assignees:', error);
      setPeople([]);
      addNotification(getApiErrorMessage(error, { locale, operation: 'support.manage' }), 'error');
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    if (ticket) {
      void load(ticket);
    } else {
      setPeople([]);
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- other ticket fields do not change who can be assigned
  }, [ticket?.id, ticket?.toDepartmentId, ticket?.toDepartment, productId, departmentCount]);

  return { people, loading };
}
