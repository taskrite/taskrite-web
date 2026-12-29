import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { ensureApiSuccess } from '@/lib/api/apiErrors';
import { field, flag, int, text, textOrNull } from '@/lib/api/payload';

export type DirectoryUser = {
  id: number;
  username: string;
  mail: string;
  name: string;
  surname: string;
  isActive: boolean;
  isEmailVerified: boolean;
  insertDatetime: string;
  phone: string | null;
  avatarUrl: string | null;
  profileImageUrl: string | null;
};

export type NewUser = {
  username: string;
  mail: string;
  name: string;
  surname: string;
  phone: string;
  location: string;
  description: string;
};
export type UserUpdate = Pick<NewUser, 'mail' | 'name' | 'surname'>;
export type CreatedUser = { createdUser: { name: string; surname: string } };

function mapUser(raw: unknown): DirectoryUser {
  return {
    id: int(raw, 'id', 'ID'),
    username: text(raw, ['username', 'Username']),
    mail: text(raw, ['mail', 'Mail']),
    name: text(raw, ['name', 'Name']),
    surname: text(raw, ['surname', 'Surname']),
    isActive: flag(raw, 'isActive', 'Is_Active', 'IsActive'),
    isEmailVerified: flag(raw, 'isEmailVerified', 'IsEmailVerified'),
    insertDatetime: text(raw, ['insertDatetime', 'Insert_Datetime']),
    phone: textOrNull(raw, 'phone', 'Phone'),
    avatarUrl: textOrNull(raw, 'avatarUrl', 'AvatarUrl'),
    profileImageUrl: textOrNull(raw, 'profileImageUrl', 'ProfileImageUrl'),
  };
}

/** Accepts `{ users: [...] }` and a bare array. */
export function mapUsers(data: unknown): DirectoryUser[] {
  const users = field(data, 'users');
  if (Array.isArray(users)) return users.map(mapUser);
  return Array.isArray(data) ? data.map(mapUser) : [];
}

async function send(url: string, method: 'POST' | 'PUT', body?: unknown): Promise<unknown> {
  const response = await authFetch(url, {
    method,
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
  });
  // The body is read before the status is checked, so an error carries only the status and not the server's code.
  const data: unknown = await response.json().catch(() => ({}));
  await ensureApiSuccess(response, 'product.manage');
  return data;
}

export async function fetchUsers(): Promise<DirectoryUser[]> {
  const response = await authFetch(API_URLS.userManagementUsers);
  await ensureApiSuccess(response, 'product.manage');
  return mapUsers(await response.json().catch(() => ({})));
}

export async function createUser(user: NewUser): Promise<CreatedUser> {
  const data = await send(API_URLS.userManagementCreate, 'POST', {
    username: user.username.trim(),
    mail: user.mail.trim(),
    name: user.name.trim(),
    surname: user.surname.trim(),
    phone: user.phone.trim() || null,
    location: user.location.trim() || null,
    description: user.description.trim() || null,
  });
  return data as CreatedUser;
}

export async function updateUser(userId: number, { mail, name, surname }: UserUpdate): Promise<void> {
  await send(API_URLS.userManagementUpdate(userId), 'PUT', {
    mail: mail.trim(),
    name: name.trim(),
    surname: surname.trim(),
  });
}

/** Resolves to the server's confirmation text, if it sent one. */
export async function resetUserPassword(userId: number): Promise<string> {
  return text(await send(API_URLS.userManagementResetPassword(userId), 'POST'), ['message']);
}
