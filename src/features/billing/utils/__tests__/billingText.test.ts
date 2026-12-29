import { getT } from '@/i18n';
import { billingPeriodLabel, billingStatusLabel, formatMoney, formatPaymentDate } from '../billingText';

const t = getT('en');

it('shows a dash instead of an incomplete or invalid amount', () => {
  expect(formatMoney(undefined, 'USD', 'en')).toBe('—');
  expect(formatMoney(5, undefined, 'en')).toBe('—');
  expect(formatMoney(5, 'not-a-currency', 'en')).toBe('—');
  expect(formatMoney(0, 'USD', 'en')).toContain('USD');
});

it('dates payments in the time zone of the device', () => {
  expect(formatPaymentDate(new Date(2026, 0, 2, 23, 59).toISOString(), 'en')).toBe('Jan 2, 2026');
  expect(formatPaymentDate(new Date(2026, 0, 3, 0, 1).toISOString(), 'en')).toBe('Jan 3, 2026');
  expect(formatPaymentDate('unknown', 'en')).toBe('—');
});

it('keeps periods and statuses this version does not know', () => {
  expect(billingPeriodLabel('ANNUAL', t)).toBe(billingPeriodLabel('yearly', t));
  expect(billingPeriodLabel('weekly', t)).toBe('weekly');
  expect(billingStatusLabel('On hold', t)).toBe('On hold');
  expect(billingStatusLabel(undefined, t)).toBe('—');
});
