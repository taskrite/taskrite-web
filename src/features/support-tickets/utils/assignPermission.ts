import { canManageMembersRole } from '@/config/productRoles';
import { field, textOrNull } from '@/lib/api/payload';

function teamMembers(team: unknown): unknown[] {
  const members = field(team, 'members');
  if (Array.isArray(members)) return members;
  return Array.isArray(team) ? team : [];
}

/** Assigning tickets needs the explicit permission or a product role that manages members. */
export function canAssignTickets(permissions: unknown, team: unknown, userId: number): boolean {
  if (field(permissions, 'canAssignSupportTickets', 'CanAssignSupportTickets')) return true;
  const currentMember = teamMembers(team).find(member => {
    const memberUserId = Number(field(member, 'userId', 'USER_ID', 'UserId', 'User_ID'));
    return Number.isFinite(memberUserId) && memberUserId === userId;
  });
  return canManageMembersRole(textOrNull(currentMember, 'roleName', 'ROLE_NAME', 'RoleName', 'role'));
}
