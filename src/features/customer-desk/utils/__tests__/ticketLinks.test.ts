import { buildCustomerPortalUrl, deskTicketKey, deskTicketLabel, normalizeTicketKey } from '../ticketLinks';

test('a ticket is addressed by its compact reference code, whatever the product prefix is', () => {
  expect(deskTicketKey({ id: 5, reference: 'CT-7KQ2-M9XD' })).toBe('7KQ2M9XD');
  expect(deskTicketKey({ id: 5, reference: 'acme1-7kq2-m9xd' })).toBe('7KQ2M9XD');
});

test('a ticket without a usable reference falls back to its number', () => {
  expect(deskTicketKey({ id: 5 })).toBe('5');
  expect(deskTicketKey({ id: 5, reference: 'CT-1' })).toBe('5');
  expect(deskTicketLabel({ id: 5, reference: null })).toBe('#5');
  expect(deskTicketLabel({ id: 5, reference: 'CT-7KQ2-M9XD' })).toBe('CT-7KQ2-M9XD');
});

test('the portal link carries the access key in its path', () => {
  expect(buildCustomerPortalUrl('abc')).toBe(`${window.location.origin}/customer-portal/abc`);
});

test.each([
  ['CT-7KQ2-M9XD', '7KQ2M9XD'],
  ['7kq2m9xd', '7KQ2M9XD'],
  ['42', '42'],
  ['12345678', '12345678'],
  ['abc', null],
  ['--', null],
  [null, null],
])('the ticket parameter %p is read as %p', (value, key) => {
  expect(normalizeTicketKey(value)).toBe(key);
});
