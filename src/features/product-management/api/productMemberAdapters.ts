import { normalizeProductRole, type ProductRoleCatalogItem } from '@/config/productRoles';
import { field, text, textOrNull } from '@/lib/api/payload';
import type { GitLabEffectivePermission, ProductMemberPermissions, TeamInvitation, TeamMember } from '../types';
import {
  ALL_GITLAB_PERMISSION_KEYS,
  type GitLabPermissionState,
  type GitLabPermissionStates,
} from '../utils/gitLabPermissions';

/** Endpoints answer either with a bare array or with the rows under a named property. */
function rowsOf(data: unknown, property: string): unknown[] {
  const nested = (data as Record<string, unknown> | null | undefined)?.[property];
  if (Array.isArray(nested)) return nested;
  return Array.isArray(data) ? data : [];
}

export function parseTeamMembers(data: unknown, productId: number, productRoles: ProductRoleCatalogItem[]) {
  return rowsOf(data, 'members').map((row, index): TeamMember => ({
    id: index + 1,
    userId: field(row, 'userId', 'USER_ID', 'UserId', 'User_ID') as TeamMember['userId'],
    productId,
    name: text(row, ['userName', 'UserName', 'USERNAME'], `User ${index + 1}`),
    email: text(row, ['email', 'Email', 'EMAIL', 'Mail']),
    role: normalizeProductRole(textOrNull(row, 'roleName', 'ROLE_NAME', 'RoleName') ?? undefined, productRoles),
    joinDate: text(row, ['joinDate', 'JoinDate', 'joinedAt']),
    avatarUrl: textOrNull(row, 'avatarUrl', 'AvatarUrl'),
    profileImageUrl: textOrNull(row, 'profileImageUrl', 'ProfileImageUrl'),
  }));
}

/** Invitation row as the API returns it (camelCase; older rows say invitedEmail). */
type InvitationDto = Partial<Omit<TeamInvitation, 'roleName'>> & { invitedEmail?: string; roleName?: string | null };

export function parseInvitations(data: unknown, fallbackProductId: number, productRoles: ProductRoleCatalogItem[]) {
  return (rowsOf(data, 'invitations') as InvitationDto[]).map((invitation): TeamInvitation => ({
    id: invitation.id ?? 0,
    productId: invitation.productId ?? fallbackProductId,
    invitedUserId: invitation.invitedUserId,
    invitedUserEmail: invitation.invitedUserEmail ?? invitation.invitedEmail ?? '',
    invitedUserName: invitation.invitedUserName ?? '',
    invitedByUserId: invitation.invitedByUserId ?? 0,
    invitedBy: invitation.invitedBy ?? '',
    deliveryStatus: invitation.deliveryStatus ?? 'pending',
    status: invitation.status ?? 0,
    roleName: normalizeProductRole(invitation.roleName, productRoles),
    invitedDate: invitation.invitedDate ?? '',
    responseDate: invitation.responseDate,
    productName: invitation.productName ?? '',
  }));
}

export function parseMemberPermissions(data: unknown): ProductMemberPermissions {
  return {
    canDeleteTasks: Boolean(field(data, 'canDeleteTasks', 'CanDeleteTasks')),
    canManageSprints: Boolean(field(data, 'canManageSprints', 'CanManageSprints')),
    canEditOtherTasks: Boolean(field(data, 'canEditOtherTasks', 'CanEditOtherTasks')),
    canAccessDeliveryControl: Boolean(field(data, 'canAccessDeliveryControl', 'CanAccessDeliveryControl')),
    canAssignSupportTickets: Boolean(field(data, 'canAssignSupportTickets', 'CanAssignSupportTickets')),
  };
}

const isPermissionState = (value: string): value is GitLabPermissionState =>
  value === 'inherit' || value === 'allow' || value === 'deny';

/** Permissions the API does not mention get `fallback`, so every known key has an explicit state. */
export function parseGitLabPermissions(
  data: unknown,
  fallback: GitLabPermissionState,
): { states: GitLabPermissionStates; effective: GitLabEffectivePermission[] } {
  const body = data as { permissions?: unknown; effectivePermissions?: unknown } | null | undefined;
  const states: GitLabPermissionStates = Object.fromEntries(ALL_GITLAB_PERMISSION_KEYS.map(key => [key, fallback]));
  const permissions: unknown[] = Array.isArray(body?.permissions) ? body.permissions : [];
  permissions.forEach(item => {
    const key = textOrNull(item, 'permission', 'Permission');
    const state = text(item, ['state', 'State']).toLowerCase();
    if (key && isPermissionState(state)) states[key] = state;
  });
  return { states, effective: Array.isArray(body?.effectivePermissions) ? body.effectivePermissions : [] };
}
