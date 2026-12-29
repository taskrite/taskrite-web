import type { BillingProfilePayload } from '../types';

export type BillingProfileErrors = Partial<Record<keyof BillingProfilePayload | 'taxNumber', string>>;

export function normalizeTaxNumber(value: string) {
  return value.replace(/\D/g, '');
}

export function isValidTckn(value: string) {
  const digits = normalizeTaxNumber(value);
  if (!/^[1-9]\d{10}$/.test(digits)) return false;
  const numbers = digits.split('').map(Number);
  const oddSum = numbers[0] + numbers[2] + numbers[4] + numbers[6] + numbers[8];
  const evenSum = numbers[1] + numbers[3] + numbers[5] + numbers[7];
  const tenth = (((oddSum * 7 - evenSum) % 10) + 10) % 10;
  const eleventh = numbers.slice(0, 10).reduce((sum, number) => sum + number, 0) % 10;
  return numbers[9] === tenth && numbers[10] === eleventh;
}

export function isValidVkn(value: string) {
  const digits = normalizeTaxNumber(value);
  if (!/^\d{10}$/.test(digits)) return false;
  const numbers = digits.split('').map(Number);
  let total = 0;
  for (let index = 0; index < 9; index += 1) {
    const valueAtPosition = (numbers[index] + 9 - index) % 10;
    const weighted = (valueAtPosition * 2 ** (9 - index)) % 9;
    total += valueAtPosition !== 0 && weighted === 0 ? 9 : weighted;
  }
  const check = (10 - (total % 10)) % 10;
  return check === numbers[9];
}

export function maskTaxNumber(value?: string | null) {
  const digits = normalizeTaxNumber(value || '');
  if (!digits) return '';
  if (digits.length <= 4) return '*'.repeat(digits.length);
  return `${digits.slice(0, 3)}${'*'.repeat(Math.max(digits.length - 5, 3))}${digits.slice(-2)}`;
}

export function validateBillingProfile(
  profile: BillingProfilePayload,
  copy: { required: string; invalidTckn: string; invalidVkn: string; email: string },
) {
  const errors: BillingProfileErrors = {};
  const requireField = (key: keyof BillingProfilePayload) => {
    if (!String(profile[key] ?? '').trim()) errors[key] = copy.required;
  };

  requireField('profileName');
  requireField('email');
  requireField('countryCode');
  requireField('city');
  requireField('addressLine1');

  if (profile.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) errors.email = copy.email;

  if (profile.billingType === 'individual') {
    requireField('firstName');
    requireField('lastName');
  }

  if (profile.billingType === 'business' && profile.businessEntityType === 'real_person') {
    requireField('firstName');
    requireField('lastName');
    requireField('companyName');
  }

  if (profile.billingType === 'business' && profile.businessEntityType === 'legal_entity') {
    requireField('companyName');
    if (!profile.taxNumber && !profile.taxNumberMasked) errors.taxNumber = copy.required;
  }

  if (profile.taxNumber) {
    if (profile.taxNumberType === 'tckn' && !isValidTckn(profile.taxNumber)) errors.taxNumber = copy.invalidTckn;
    if (profile.taxNumberType === 'vkn' && !isValidVkn(profile.taxNumber)) errors.taxNumber = copy.invalidVkn;
  }

  return errors;
}
