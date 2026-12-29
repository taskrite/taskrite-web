import { isActiveProductWorkspace, normalizeProductWorkspace } from '../productAccount';

describe('productAccount', () => {
  it('normalizes product and account fields from SaaS-shaped payloads', () => {
    expect(
      normalizeProductWorkspace({
        ProductId: 42,
        productName: 'Core CRM',
        AccountId: '7',
        AccountName: 'Acme',
        AccountSlug: 'acme',
        DeploymentType: 'SaaS',
      }),
    ).toEqual({
      id: 42,
      name: 'Core CRM',
      accountId: 7,
      accountName: 'Acme',
      accountSlug: 'acme',
      accountStatus: '',
      deploymentType: 'SaaS',
      productImageUrl: null,
    });
  });

  it('keeps who manages the product', () => {
    expect(normalizeProductWorkspace({ id: 5, name: 'Support', managerUserId: 7 }).managerUserId).toBe(7);
    expect(normalizeProductWorkspace({ id: 5, name: 'Support', managerUserId: 0 })).not.toHaveProperty('managerUserId');
  });

  it('accepts tenant aliases for future multi-tenant APIs', () => {
    expect(
      normalizeProductWorkspace({
        id: 5,
        name: 'Support',
        tenantId: 11,
        tenantName: 'Beta Team',
        tenantSlug: 'beta',
        tenantStatus: 'active',
      }),
    ).toMatchObject({
      id: 5,
      name: 'Support',
      accountId: 11,
      accountName: 'Beta Team',
      accountSlug: 'beta',
      accountStatus: 'active',
    });
  });

  it('keeps legacy product payloads valid when account data is absent', () => {
    expect(normalizeProductWorkspace({ ID: 3, PRODUCT_NAME: 'Legacy' })).toMatchObject({
      id: 3,
      name: 'Legacy',
      accountId: null,
      accountName: '',
      accountSlug: '',
    });
  });

  it('filters inactive products using status or active fields', () => {
    expect(isActiveProductWorkspace({ status: 'active' })).toBe(true);
    expect(isActiveProductWorkspace({ Status: 'inactive' })).toBe(false);
    expect(isActiveProductWorkspace({ isActive: 'true' })).toBe(true);
    expect(isActiveProductWorkspace({ Active: 0 })).toBe(false);
  });
});
