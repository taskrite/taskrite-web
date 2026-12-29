import { isValidTckn, isValidVkn, maskTaxNumber, normalizeTaxNumber, validateBillingProfile } from '../validation';

describe('checkout billing validation', () => {
  const copy = {
    required: 'Required',
    invalidTckn: 'Invalid TCKN',
    invalidVkn: 'Invalid VKN',
    email: 'Invalid email',
  };

  it('normalizes and masks tax identifiers without exposing the full value', () => {
    expect(normalizeTaxNumber('100 000 001 46')).toBe('10000000146');
    expect(maskTaxNumber('10000000146')).toBe('100******46');
  });

  it('validates Turkish TCKN checksum', () => {
    expect(isValidTckn('10000000146')).toBe(true);
    expect(isValidTckn('12345678910')).toBe(false);
  });

  it('validates Turkish VKN checksum', () => {
    expect(isValidVkn('1234567890')).toBe(true);
    expect(isValidVkn('1111111111')).toBe(false);
  });

  it('validates legal entity billing profile requirements', () => {
    const errors = validateBillingProfile(
      {
        billingType: 'business',
        businessEntityType: 'legal_entity',
        profileName: 'Company',
        companyName: 'Example Ltd',
        email: 'billing@example.com',
        countryCode: 'TR',
        city: 'Istanbul',
        addressLine1: 'Address',
        taxNumberType: 'vkn',
        taxNumber: '1111111111',
      },
      copy,
    );

    expect(errors.taxNumber).toBe('Invalid VKN');
  });
});
