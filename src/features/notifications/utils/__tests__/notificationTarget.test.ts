import { resolveNotificationTarget } from '../notificationTarget';
import { authFetch } from '@/lib/api/apiClient';
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const mock = authFetch as jest.Mock;
const products = [
  { id: 101, name: 'Atlas', accountId: 11 },
  { id: 202, name: 'Atlas', accountId: 22 },
] as any;
beforeEach(() => mock.mockReset());
it.each(['/crm/support-mail?workspace=202&ticketId=8', '/crm/support-mail?workspace=202'])(
  'support mail notification target is unavailable without an API request: %s',
  async href => {
    await expect(resolveNotificationTarget(href, products)).rejects.toMatchObject({ reason: 'unavailable' });
    expect(mock).not.toHaveBeenCalled();
  },
);
it('uses the authorized record product ID and canonical route, never an ambiguous product name', async () => {
  mock.mockResolvedValue({ ok: true, json: async () => ({ id: 7, productId: 202 }) });
  await expect(resolveNotificationTarget('/tasks?taskId=7&productId=202', products)).resolves.toEqual({
    productId: 202,
    href: '/crm/products/202/tasks/7',
  });
});
it.each([403, 404, 410])('rejects inaccessible or deleted source %s', async status => {
  mock.mockResolvedValue({ ok: false, status });
  await expect(resolveNotificationTarget('/tasks?taskId=7', products)).rejects.toMatchObject({ reason: 'unavailable' });
});
it('does not trust an account/product ID in the URL or navigate an inaccessible product', async () => {
  mock.mockResolvedValue({ ok: true, json: async () => ({ id: 7, productId: 202 }) });
  await expect(resolveNotificationTarget('/tasks?taskId=7&productId=101', products)).rejects.toMatchObject({
    reason: 'unavailable',
  });
  await expect(resolveNotificationTarget('/tasks?taskId=7', products.slice(0, 1))).rejects.toMatchObject({
    reason: 'unavailable',
  });
});
it.each([
  'https://evil.test',
  '//evil.test',
  '/crm/support-tickets/8',
  '/crm/calendar?eventId=8',
  '/crm/chat?groupId=1',
])('fails closed for unknown or contextless target %s', async href => {
  await expect(resolveNotificationTarget(href, products)).rejects.toBeDefined();
  expect(mock).not.toHaveBeenCalled();
});
it('validates ticket, calendar and mention membership before returning a scoped destination', async () => {
  mock
    .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 8 }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ id: 9 }) })
    .mockResolvedValueOnce({ ok: true, json: async () => [{ id: 12 }] })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ items: [{ id: 5, groupId: 12 }] }) });
  expect((await resolveNotificationTarget('/crm/support-tickets/8?productId=202', products)).href).toBe(
    '/crm/support-tickets/8?workspace=202',
  );
  expect((await resolveNotificationTarget('/crm/calendar?eventId=9&productId=202', products)).productId).toBe(202);
  expect((await resolveNotificationTarget('/crm/chat?groupId=12&messageId=5&productId=202', products)).href).toBe(
    '/crm/chat?groupId=12&messageId=5',
  );
});
it('a network failure is retryable and makes no fallback navigation', async () => {
  mock.mockRejectedValue(new Error('offline'));
  await expect(resolveNotificationTarget('/tasks?taskId=7', products)).rejects.toMatchObject({ reason: 'network' });
});

it.each([5, 999])(
  'seeks the exact authorized mention %s with a bounded cursor, including old messages',
  async message => {
    mock
      .mockResolvedValueOnce({ ok: true, json: async () => [{ id: 12 }] })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ items: [{ id: message, groupId: 12 }] }) });
    await expect(
      resolveNotificationTarget(`/crm/chat?groupId=12&messageId=${message}&productId=202`, products),
    ).resolves.toMatchObject({ productId: 202 });
    expect(String(mock.mock.calls[1][0])).toContain(`beforeMessageId=${message + 1}`);
    expect(String(mock.mock.calls[1][0])).toContain('pageSize=1');
  },
);
it.each([{ items: [] }, { items: [{ id: 4, groupId: 12 }] }, { items: [{ id: 5, groupId: 13 }] }])(
  'rejects missing or mismatched messages',
  async ({ items }) => {
    mock
      .mockResolvedValueOnce({ ok: true, json: async () => [{ id: 12 }] })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ items }) });
    await expect(
      resolveNotificationTarget('/crm/chat?groupId=12&messageId=5&productId=202', products),
    ).rejects.toMatchObject({ reason: 'unavailable' });
  },
);
it.each([403, 404, 503])('preserves mention failure %s without a successful destination', async status => {
  mock.mockResolvedValueOnce({ ok: true, json: async () => [{ id: 12 }] }).mockResolvedValueOnce({ ok: false, status });
  await expect(
    resolveNotificationTarget('/crm/chat?groupId=12&messageId=5&productId=202', products),
  ).rejects.toMatchObject({ reason: status === 503 ? 'network' : 'unavailable' });
});

it('opens a customer desk ticket by its reference code only after the scoped desk API authorizes it', async () => {
  mock.mockResolvedValueOnce({ ok: true, json: async () => ({ id: 4, reference: 'CT-7KQ2-M9XD' }) });
  await expect(
    resolveNotificationTarget('/crm/customer-ticket-reporting?workspace=202&ticket=7KQ2M9XD', products),
  ).resolves.toEqual({ productId: 202, href: '/crm/customer-ticket-reporting?ticket=7KQ2M9XD' });
  expect(String(mock.mock.calls[0][0])).toContain('/api/products/202/customer-ticketing/desk/tickets/by-key/7KQ2M9XD');
  mock.mockResolvedValueOnce({ ok: false, status: 404 });
  await expect(
    resolveNotificationTarget('/crm/customer-ticket-reporting?workspace=202&ticket=ZZZZ9999', products),
  ).rejects.toMatchObject({ reason: 'unavailable' });
});
