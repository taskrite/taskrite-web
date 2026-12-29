export const CREATE_BRANCH_COOKIE = 'createBranchFirst';
export const PREFERENCE_COOKIE_DAYS = 365;
export const preferenceStorageNotice = (locale: string) =>
  locale === 'tr'
    ? `Bu tercih bu tarayıcıda ${PREFERENCE_COOKIE_DAYS} gün hatırlanır.`
    : `This preference is remembered in this browser for ${PREFERENCE_COOKIE_DAYS} days.`;

export const preferenceCookieAttributes = (protocol: string) =>
  ';path=/;SameSite=Lax' + (protocol === 'https:' ? ';Secure' : '');

export const getCookie = (name: string): string | null => {
  if (typeof document === 'undefined') return null;
  const nameEQ = name + '=';
  const cookies = document.cookie ? document.cookie.split(';') : [];
  for (let cookie of cookies) {
    cookie = cookie.trim();
    if (cookie.indexOf(nameEQ) === 0) {
      return cookie.substring(nameEQ.length);
    }
  }
  return null;
};

export const setCookie = (name: string, value: string, days: number = PREFERENCE_COOKIE_DAYS) => {
  if (typeof document === 'undefined') return;
  const d = new Date();
  d.setTime(d.getTime() + days * 24 * 60 * 60 * 1000);
  const expires = 'expires=' + d.toUTCString();
  document.cookie = name + '=' + value + ';' + expires + preferenceCookieAttributes(window.location.protocol);
};

export const deleteCookie = (name: string) => {
  if (typeof document === 'undefined') return;
  document.cookie = name + '=; Max-Age=0' + preferenceCookieAttributes(window.location.protocol);
};
