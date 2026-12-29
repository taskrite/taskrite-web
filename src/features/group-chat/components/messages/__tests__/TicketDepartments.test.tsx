import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fetchProductDepartments } from '@/features/support-tickets/api/supportTicketApi';
import type { SupportTicket } from '../../../types';
import { TicketDepartments } from '../embeds/TicketDepartments';

jest.mock('@/context/ProductContext', () => ({ useProduct: () => ({ currentProductId: 10 }) }));
jest.mock('@/features/support-tickets/api/supportTicketApi', () => ({ fetchProductDepartments: jest.fn() }));

const show = (fromDepartment: unknown, toDepartment: unknown) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TicketDepartments ticket={{ fromDepartment, toDepartment } as SupportTicket} />
    </QueryClientProvider>,
  );

test('department ids are shown by name', async () => {
  (fetchProductDepartments as jest.Mock).mockResolvedValue([
    { id: 3, name: 'Sales' },
    { id: 4, name: 'IT' },
  ]);
  show(3, '4');
  expect(await screen.findByText('Sales → IT')).toBeInTheDocument();
});

test('an id without a known name is left out, a name is shown as it is', async () => {
  (fetchProductDepartments as jest.Mock).mockRejectedValue(new Error('Forbidden'));
  const { container } = show(3, 'IT');
  await waitFor(() => expect(fetchProductDepartments).toHaveBeenCalledTimes(1));
  expect(container).toHaveTextContent(/^IT$/);
});
