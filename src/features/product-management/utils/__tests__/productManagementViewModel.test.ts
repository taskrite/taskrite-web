import {
  buildProductManagementStats,
  filterMembers,
  filterProducts,
  getProductHealth,
  getProductSignal,
  type ProductOpsSignal,
} from '../productManagementViewModel';
import type { Product, TeamMember } from '../../types';

const products: Product[] = [
  {
    id: 1,
    name: 'Core CRM',
    manager: 'Ada',
    managerUserId: 10,
    status: 'active',
    teamSize: 3,
    createdAt: '2026-01-01',
    description: 'Customer workflows',
  },
  {
    id: 2,
    name: 'Empty Product',
    manager: 'Grace',
    managerUserId: 11,
    status: 'active',
    teamSize: 0,
    createdAt: '2026-01-02',
    description: '',
  },
  {
    id: 3,
    name: 'Legacy Ops',
    manager: 'Linus',
    managerUserId: 12,
    status: 'inactive',
    teamSize: 2,
    createdAt: '2026-01-03',
    description: 'Archived delivery',
  },
];

const signals: Record<number, ProductOpsSignal> = {
  1: {
    pendingInvitations: 1,
    invitationsLoaded: true,
    gitlabConnections: 1,
    activeGitlabConnections: 1,
    gitlabLoaded: true,
    gitlabProjectNames: ['crm-core'],
  },
  2: {
    pendingInvitations: 0,
    invitationsLoaded: true,
    gitlabConnections: 0,
    activeGitlabConnections: 0,
    gitlabLoaded: true,
    gitlabProjectNames: [],
  },
};

describe('productManagementViewModel', () => {
  it('classifies product health from product state and operational signal', () => {
    expect(getProductHealth(products[0], signals[1])).toBe('attention');
    expect(getProductHealth(products[1], signals[2])).toBe('setup');
    expect(getProductHealth(products[2], getProductSignal(signals, 3))).toBe('inactive');
  });

  it('filters products by text, integration project name, and attention status', () => {
    expect(filterProducts(products, signals, 'crm-core', 'all').map(product => product.id)).toEqual([1]);
    expect(filterProducts(products, signals, '', 'attention').map(product => product.id)).toEqual([1, 2]);
  });

  it('filters members by search text and role', () => {
    const members: TeamMember[] = [
      { id: 1, userId: 1, productId: 1, name: 'Ada Lovelace', email: 'ada@example.com', role: 'Owner', joinDate: '' },
      {
        id: 2,
        userId: 2,
        productId: 1,
        name: 'Grace Hopper',
        email: 'grace@example.com',
        role: 'Developer',
        joinDate: '',
      },
    ];

    expect(filterMembers(members, 'grace', 'all').map(member => member.id)).toEqual([2]);
    expect(filterMembers(members, '', 'Owner').map(member => member.id)).toEqual([1]);
  });

  it('builds aggregate dashboard stats', () => {
    expect(buildProductManagementStats(products, signals, 2)).toMatchObject({
      total: 3,
      active: 2,
      inactive: 1,
      pendingInvitations: 1,
      pendingMyInvitations: 2,
      activeIntegrations: 1,
      members: 5,
      integrationIssues: 0,
      attention: 2,
    });
  });
});

it('does not flag an optional missing integration, but preserves configured connection problems', () => {
  const absent = { ...signals[2], pendingInvitations: 0 };
  expect(getProductHealth(products[0], absent)).toBe('healthy');
  expect(filterProducts([products[0]], { 1: absent }, '', 'attention')).toEqual([]);
  const broken = { ...absent, gitlabConnections: 1, activeGitlabConnections: 0 };
  expect(getProductHealth(products[0], broken)).toBe('attention');
  expect(buildProductManagementStats([products[0]], { 1: broken }, 0)).toMatchObject({
    attention: 1,
    integrationIssues: 1,
  });
});
