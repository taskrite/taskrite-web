import { useProduct } from '@/context/ProductContext';
import { useProductDepartmentsQuery } from '@/features/support-tickets/api/ticketQueries';
import { departmentLabel } from '@/features/support-tickets/utils/departments';
import type { SupportTicket } from '../../../types';
import { EmbedMetaText } from './ResourceEmbedCard';

/** "Sales → IT": the departments of a ticket by name; one whose name is not known is left out. */
export function TicketDepartments({ ticket }: { ticket: SupportTicket }) {
  const { currentProductId } = useProduct();
  const { data: departments = [] } = useProductDepartmentsQuery(currentProductId);
  const route = [ticket.fromDepartment, ticket.toDepartment]
    .map(value => departmentLabel(departments, value))
    .filter(Boolean)
    .join(' → ');
  return route ? <EmbedMetaText>{route}</EmbedMetaText> : null;
}
