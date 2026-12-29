import {
  billingRecipientName,
  createBillingProfileForm,
  toBillingProfilePayload,
  withBillingType,
  withBusinessEntityType,
} from '../billingProfileForm';
import type { BillingProfile } from '../../types';

const company: BillingProfile = {
  id: 4,
  billingType: 'business',
  businessEntityType: 'legal_entity',
  companyName: 'Example Ltd',
  taxOffice: 'Besiktas',
  taxNumberType: 'vkn',
  taxNumberMasked: '123****90',
};

describe('billing profile form', () => {
  it('starts a new profile as an individual in Turkey', () => {
    expect(createBillingProfileForm(null)).toMatchObject({
      billingType: 'individual',
      businessEntityType: null,
      taxNumberType: 'tckn',
      countryCode: 'TR',
      isDefault: false,
    });
  });

  it('drops company data and the typed tax number when switching to an individual', () => {
    const form = withBillingType({ ...createBillingProfileForm(company), taxNumber: '1234567890' }, 'individual');

    expect(form).toMatchObject({
      billingType: 'individual',
      businessEntityType: null,
      companyName: '',
      taxOffice: '',
      taxNumberType: 'tckn',
      taxNumber: '',
      replaceTaxNumber: true,
    });
  });

  it('selects the tax number type that belongs to the business type', () => {
    const business = withBillingType(createBillingProfileForm(null), 'business');

    expect(business).toMatchObject({ businessEntityType: 'legal_entity', taxNumberType: 'vkn' });
    expect(withBusinessEntityType(business, 'real_person')).toMatchObject({
      businessEntityType: 'real_person',
      taxNumberType: 'tckn',
    });
  });

  it('never sends the masked number and keeps the stored one when nothing was typed', () => {
    const form = createBillingProfileForm(company);

    expect(toBillingProfilePayload({ ...form, taxNumber: '', replaceTaxNumber: true })).not.toHaveProperty('taxNumber');
    expect(toBillingProfilePayload(form)).toMatchObject({ replaceTaxNumber: false });
    expect(toBillingProfilePayload(form)).not.toHaveProperty('taxNumberMasked');
    expect(toBillingProfilePayload({ ...form, taxNumber: '1234567890', replaceTaxNumber: true })).toMatchObject({
      taxNumber: '1234567890',
      replaceTaxNumber: true,
    });
  });

  it('names the recipient after the company, then the person, then the profile type', () => {
    const labels = { business: 'Business', individual: 'Individual' };

    expect(billingRecipientName(company, labels)).toBe('Example Ltd');
    expect(billingRecipientName({ ...company, companyName: '', firstName: 'Ada', lastName: 'Lale' }, labels)).toBe(
      'Ada Lale',
    );
    expect(billingRecipientName({ billingType: 'business' }, labels)).toBe('Business');
    expect(billingRecipientName({ billingType: 'individual', companyName: 'Ignored' }, labels)).toBe('Individual');
  });
});
