import type { BillingProfile, BillingProfilePayload, BillingProfileType, BusinessEntityType } from '../types';

export function createBillingProfileForm(profile: BillingProfile | null): BillingProfilePayload {
  return {
    billingType: profile?.billingType ?? 'individual',
    businessEntityType: profile?.businessEntityType ?? null,
    profileName: profile?.profileName ?? '',
    firstName: profile?.firstName ?? '',
    lastName: profile?.lastName ?? '',
    companyName: profile?.companyName ?? '',
    taxOffice: profile?.taxOffice ?? '',
    taxNumberType: profile?.taxNumberType ?? 'tckn',
    taxNumberMasked: profile?.taxNumberMasked ?? null,
    email: profile?.email ?? '',
    phone: profile?.phone ?? '',
    countryCode: profile?.countryCode ?? 'TR',
    city: profile?.city ?? '',
    district: profile?.district ?? '',
    addressLine1: profile?.addressLine1 ?? '',
    addressLine2: profile?.addressLine2 ?? '',
    postalCode: profile?.postalCode ?? '',
    isDefault: profile?.isDefault ?? false,
  };
}

/** Legal entities are identified by VKN, people by TCKN; the number typed for the old type is dropped. */
export function withBusinessEntityType(
  form: BillingProfilePayload,
  businessEntityType: BusinessEntityType,
): BillingProfilePayload {
  return {
    ...form,
    businessEntityType,
    taxNumberType: businessEntityType === 'legal_entity' ? 'vkn' : 'tckn',
    taxNumber: '',
    replaceTaxNumber: true,
  };
}

export function withBillingType(form: BillingProfilePayload, billingType: BillingProfileType): BillingProfilePayload {
  if (billingType === 'business') return withBusinessEntityType({ ...form, billingType }, 'legal_entity');
  return {
    ...form,
    billingType,
    businessEntityType: null,
    companyName: '',
    taxOffice: '',
    taxNumberType: 'tckn',
    taxNumber: '',
    replaceTaxNumber: true,
  };
}

/** The masked number is display-only, and an empty number means "keep the stored one". */
export function toBillingProfilePayload(form: BillingProfilePayload): BillingProfilePayload {
  const payload = { ...form };
  if (!payload.taxNumber) {
    delete payload.taxNumber;
    payload.replaceTaxNumber = false;
  }
  delete payload.taxNumberMasked;
  return payload;
}

export function billingRecipientName(profile: BillingProfile, labels: { business: string; individual: string }) {
  const personName = `${profile.firstName || ''} ${profile.lastName || ''}`.trim();
  if (profile.billingType === 'business') return profile.companyName || personName || labels.business;
  return personName || labels.individual;
}
