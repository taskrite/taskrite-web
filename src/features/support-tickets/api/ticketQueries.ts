import { useQuery } from '@tanstack/react-query';
import { fetchProductDepartments } from './supportTicketApi';

const DEPARTMENTS_STALE_MS = 5 * 60 * 1000;

const ticketQueryKeys = {
  all: ['support-tickets'] as const,
  product: (productId: number | null) => [...ticketQueryKeys.all, 'product', productId ?? 'no-product'] as const,
  departments: (productId: number | null) => [...ticketQueryKeys.product(productId), 'departments'] as const,
};

/** Departments of the product, shared by everything that only has to show their names. */
export function useProductDepartmentsQuery(productId: number | null) {
  return useQuery({
    queryKey: ticketQueryKeys.departments(productId),
    queryFn: ({ signal }) => fetchProductDepartments(productId!, signal),
    enabled: productId !== null,
    retry: false,
    staleTime: DEPARTMENTS_STALE_MS,
  });
}
