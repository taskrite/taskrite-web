import { translate, type Locale } from '@/i18n';

/** Role of the account itself; undefined for roles this screen has no word for. */
export function accountRoleLabel(role: string | undefined, locale: Locale): string | undefined {
  if (role === 'admin') return translate(locale, 'ui.profile.administrator');
  if (role === 'user' || role === 'member') return translate(locale, 'ui.profile.member');
  return undefined;
}

/** The role as a word (Owner / Sahip) rather than the raw API value (owner), where a translation exists. */
export function workspaceRoleLabel(role: string, locale: Locale): string {
  const key = `workspaceRoles.${role.toLowerCase()}`;
  const label = translate(locale, key);
  return label === key ? role : label;
}
