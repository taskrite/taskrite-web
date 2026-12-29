import { translate, type Locale } from '@/i18n';
import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import { getDateLocale } from '@/lib/format/localeFormatting';
import type { DirectoryUser } from '../api/userManagementApi';

export type DirectoryFilters = Record<'username' | 'name' | 'email' | 'status' | 'verified' | 'createdAt', string>;

export const EMPTY_FILTERS: DirectoryFilters = {
  username: '',
  name: '',
  email: '',
  status: '',
  verified: '',
  createdAt: '',
};

export const activeLabel = (user: DirectoryUser, locale: Locale) =>
  translate(locale, user.isActive ? 'ui.userManagement.active' : 'ui.userManagement.passive');

export const verifiedLabel = (user: DirectoryUser, locale: Locale) =>
  translate(locale, user.isEmailVerified ? 'ui.userManagement.verified' : 'ui.userManagement.waitingVerification');

export function formatCreatedAt(value: string, locale: Locale) {
  if (!value) return '-';
  const parsed = parseBusinessTimestamp(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat(getDateLocale(locale), {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(parsed);
}

/** Every filter is matched against the text its column shows, in the current language. */
export function filterUsers(users: DirectoryUser[], filters: DirectoryFilters, locale: Locale): DirectoryUser[] {
  const matches = (shown: string, filter: string) => shown.toLowerCase().includes(filter.trim().toLowerCase());
  return users.filter(
    user =>
      matches(user.username, filters.username) &&
      matches(`${user.name} ${user.surname}`.trim(), filters.name) &&
      matches(user.mail, filters.email) &&
      matches(activeLabel(user, locale), filters.status) &&
      matches(verifiedLabel(user, locale), filters.verified) &&
      matches(formatCreatedAt(user.insertDatetime, locale), filters.createdAt),
  );
}
