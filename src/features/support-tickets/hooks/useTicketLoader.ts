import React from 'react';
import { fetchSupportTicketDetail } from '../api/supportTicketApi';
import type { useSupportTeam } from './useSupportTeam';

type DepartmentResolvers = Pick<
  ReturnType<typeof useSupportTeam>,
  'getDepartmentIdFromValue' | 'getDepartmentNameById'
>;

/** Loads one ticket with its department names filled in; changes identity once the departments are known. */
export function useTicketLoader(
  productId: number | null,
  { getDepartmentIdFromValue, getDepartmentNameById }: DepartmentResolvers,
) {
  return React.useCallback(
    async (ticketId: number) => {
      if (!productId) throw new Error('No workspace');
      return fetchSupportTicketDetail(productId, ticketId, getDepartmentIdFromValue, getDepartmentNameById);
    },
    [productId, getDepartmentIdFromValue, getDepartmentNameById],
  );
}
