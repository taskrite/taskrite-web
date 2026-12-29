import type { DepartmentMember, ProductUser } from '../types';

/** Department_Users.Role: "manager" or "member"; empty reads as member, other legacy values are shown as they are. */
export function departmentMemberRole(role?: string | null): string {
  const value = (role ?? '').trim().toLowerCase();
  return value || 'member';
}

export const isDepartmentManager = (member: Pick<DepartmentMember, 'role'>) =>
  departmentMemberRole(member.role) === 'manager';

export function departmentRoleLabel(
  role: string | null | undefined,
  labels: { roleManager: string; roleMember: string },
): string {
  const normalized = departmentMemberRole(role);
  if (normalized === 'manager') return labels.roleManager;
  if (normalized === 'member' || !role) return labels.roleMember;
  return role.charAt(0).toUpperCase() + role.slice(1);
}

/** `role` is a department role, or "all". */
export function filterDepartmentMembers(members: DepartmentMember[], search: string, role: string) {
  const term = search.trim().toLowerCase();
  return members.filter(member => {
    const matchesSearch =
      !term ||
      member.userName.toLowerCase().includes(term) ||
      member.email.toLowerCase().includes(term) ||
      (member.role || '').toLowerCase().includes(term);
    return matchesSearch && (role === 'all' || departmentMemberRole(member.role) === role);
  });
}

/** People of the product who are not in the department yet; each person once. */
export function assignableUsers(productUsers: ProductUser[], members: DepartmentMember[]): ProductUser[] {
  const assigned = new Set(members.map(member => member.userId));
  const candidates = productUsers.filter(user => user.userId > 0 && !assigned.has(user.userId));
  return Array.from(new Map(candidates.map(user => [user.userId, user])).values());
}

export function searchProductUsers(users: ProductUser[], search: string, locale: string) {
  const term = search.trim().toLocaleLowerCase(locale);
  return users.filter(
    user => !term || `${user.name} ${user.email} ${user.role}`.toLocaleLowerCase(locale).includes(term),
  );
}
