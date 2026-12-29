import type { Product, TeamInvitation, TeamMember } from '../types';

export type StatusFilter = 'all' | 'active' | 'inactive' | 'attention';
export type ProductHealth = 'healthy' | 'attention' | 'inactive' | 'setup';

export type ProductOpsSignal = {
  pendingInvitations: number;
  invitationsLoaded: boolean;
  gitlabConnections: number;
  activeGitlabConnections: number;
  gitlabLoaded: boolean;
  gitlabProjectNames: string[];
};

export const emptyProductOpsSignal: ProductOpsSignal = {
  pendingInvitations: 0,
  invitationsLoaded: false,
  gitlabConnections: 0,
  activeGitlabConnections: 0,
  gitlabLoaded: false,
  gitlabProjectNames: [],
};

export function getProductSignal(signals: Record<number, ProductOpsSignal>, productId: number): ProductOpsSignal {
  return signals[productId] ?? emptyProductOpsSignal;
}

export function getProductHealth(product: Product, signal: ProductOpsSignal): ProductHealth {
  if (product.status === 'inactive') return 'inactive';
  if (product.teamSize === 0) return 'setup';
  if (
    (signal.gitlabLoaded && signal.gitlabConnections > 0 && signal.activeGitlabConnections === 0) ||
    signal.pendingInvitations > 0
  )
    return 'attention';
  return 'healthy';
}

export function filterProducts(
  products: Product[],
  signals: Record<number, ProductOpsSignal>,
  searchQuery: string,
  statusFilter: StatusFilter,
) {
  const q = searchQuery.trim().toLowerCase();

  return products.filter(product => {
    const signal = getProductSignal(signals, product.id);
    const matchesSearch =
      !q ||
      product.name.toLowerCase().includes(q) ||
      product.manager.toLowerCase().includes(q) ||
      product.description.toLowerCase().includes(q) ||
      signal.gitlabProjectNames.some(name => name.toLowerCase().includes(q));
    const health = getProductHealth(product, signal);
    const matchesStatus =
      statusFilter === 'all' ||
      product.status === statusFilter ||
      (statusFilter === 'attention' && (health === 'attention' || health === 'setup'));

    return matchesSearch && matchesStatus;
  });
}

export function filterMembers(teamMembers: TeamMember[], searchQuery: string, roleFilter: string) {
  const q = searchQuery.trim().toLowerCase();

  return teamMembers.filter(member => {
    const matchesSearch =
      !q ||
      member.name.toLowerCase().includes(q) ||
      member.email.toLowerCase().includes(q) ||
      member.role.toLowerCase().includes(q);
    const matchesRole = roleFilter === 'all' || member.role === roleFilter;

    return matchesSearch && matchesRole;
  });
}

export const isPendingInvitation = (invitation: TeamInvitation) => Number(invitation.status) === 0;

export function getPendingInvitations(teamInvitations: TeamInvitation[], productId?: number) {
  if (!productId) return [];
  return teamInvitations.filter(invitation => invitation.productId === productId && invitation.status === 0);
}

export function buildProductManagementStats(
  products: Product[],
  signals: Record<number, ProductOpsSignal>,
  pendingMyInvitationCount: number,
) {
  const active = products.filter(product => product.status === 'active').length;
  const inactive = products.filter(product => product.status === 'inactive').length;
  const pendingInvitations = Object.values(signals).reduce((sum, item) => sum + item.pendingInvitations, 0);
  const activeIntegrations = Object.values(signals).reduce((sum, item) => sum + item.activeGitlabConnections, 0);
  const members = products.reduce((sum, product) => sum + (product.teamSize || 0), 0);
  const integrationIssues = products.filter(product => {
    const signal = getProductSignal(signals, product.id);
    return (
      signal.gitlabLoaded &&
      signal.gitlabConnections > 0 &&
      signal.activeGitlabConnections === 0 &&
      product.status === 'active'
    );
  }).length;
  const attention = products.filter(product => {
    const health = getProductHealth(product, getProductSignal(signals, product.id));
    return health === 'attention' || health === 'setup';
  }).length;

  return {
    total: products.length,
    active,
    inactive,
    pendingInvitations,
    pendingMyInvitations: pendingMyInvitationCount,
    activeIntegrations,
    members,
    integrationIssues,
    attention,
  };
}
