import { fetchCustomerPortalSession } from '../../api/customerPortal';
import {
  fetchCustomerTicketReport,
  createCustomerTicketCustomer,
  sendOperationsCustomerTicketMessage,
} from '../../api/customerTicketing';
import { authFetch } from '@/lib/api/apiClient';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
test.each([403, 404, 409, 428, 429, 500])('report service retains %s and hides raw backend text', async status => {
  (authFetch as jest.Mock).mockResolvedValue(
    new Response(JSON.stringify({ message: 'SQL secret stack', error: 'private' }), { status }),
  );
  try {
    await fetchCustomerTicketReport(1);
    throw new Error('Expected rejection');
  } catch (error) {
    expect(error).toMatchObject({ status, operation: 'report.manage' });
    expect(getApiErrorMessage(error, { locale: 'en' })).not.toMatch(/SQL|secret|private|stack/);
  }
});
test.each(['create', 'message'])('report %s mutation rejects denial without success data', async action => {
  (authFetch as jest.Mock).mockResolvedValue(new Response('{}', { status: 403 }));
  const promise =
    action === 'create'
      ? createCustomerTicketCustomer(1, {
          companyName: 'Draft',
          contactName: 'Contact',
          contactEmail: 'a@example.test',
        })
      : sendOperationsCustomerTicketMessage(1, 2, { messageBody: 'Draft' });
  await expect(promise).rejects.toMatchObject({ status: 403, operation: 'report.manage' });
});
test('public portal uses the same safe contract without sending credentials through authFetch', async () => {
  const fetch = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response('{"message":"secret"}', { status: 404 }));
  try {
    await expect(fetchCustomerPortalSession('test-link')).rejects.toMatchObject({
      status: 404,
      operation: 'report.manage',
    });
  } finally {
    fetch.mockRestore();
  }
});
