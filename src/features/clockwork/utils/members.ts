import { field } from '@/lib/api/payload';
import type { ClockworkUserFilterOption } from './presentation';

function memberItems(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  const { members, Members } = (payload ?? {}) as { members?: unknown; Members?: unknown };
  if (Array.isArray(members)) return members;
  return Array.isArray(Members) ? Members : [];
}

/** People of a product team response; entries without a usable id are left out. */
export function parseProductMembers(payload: unknown): ClockworkUserFilterOption[] {
  return memberItems(payload).flatMap(item => {
    const userId = Number(field(item, 'userId', 'UserId', 'id', 'Id'));
    if (!Number.isFinite(userId) || userId <= 0) return [];
    const fallbackName = `User #${userId}`;
    const name = String(field(item, 'name', 'Name', 'userName', 'UserName', 'email', 'Email') ?? fallbackName).trim();
    return [
      {
        userId,
        name: name || fallbackName,
        avatarUrl: (field(item, 'avatarUrl', 'AvatarUrl') ?? null) as ClockworkUserFilterOption['avatarUrl'],
        profileImageUrl: (field(item, 'profileImageUrl', 'ProfileImageUrl') ??
          null) as ClockworkUserFilterOption['profileImageUrl'],
        roleName: (field(item, 'roleName', 'RoleName', 'role', 'Role') ?? '') as ClockworkUserFilterOption['roleName'],
      },
    ];
  });
}
