import { API_BASE_URL } from '@/config/apiConfig';
import { authFetch } from '../api/apiClient';
import { SESSION_SCOPE_RESET_EVENT } from '../auth/sessionScope';

let revision = 0;
const listeners = new Set<() => void>();
type Entry = { users: number; controller: AbortController; promise: Promise<string>; url?: string };
const entries = new Map<string, Entry>();
const validators = new Set<symbol>();

export function privateImagePath(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value, API_BASE_URL);
    return url.origin === new URL(API_BASE_URL).origin &&
      (/^\/api\/products\/[1-9]\d*\/logo$/i.test(url.pathname) ||
        /^\/api\/cdn\/file\/[1-9]\d*$/i.test(url.pathname) ||
        /^\/uploads\/avatars\/user-[1-9]\d*-[a-f0-9]{32}\.(png|jpg|jpeg|gif|webp)$/i.test(url.pathname))
      ? url.href
      : null;
  } catch {
    return null;
  }
}

// Live consumers share one authorized Blob. There is no persisted/TTL permission cache.
export function invalidatePrivateImages() {
  revision++;
  entries.forEach(entry => {
    entry.controller.abort();
    if (entry.url) URL.revokeObjectURL(entry.url);
    entry.url = undefined;
  });
  entries.clear();
  listeners.forEach(notify => notify());
}
export const privateImageRevision = () => revision;
export const privateImagesBlocked = () => validators.size > 0;
export function beginPrivateImageValidation() {
  const owner = Symbol();
  validators.add(owner);
  invalidatePrivateImages();
  return () => {
    if (!validators.delete(owner)) return;
    revision++;
    listeners.forEach(notify => notify());
  };
}
export function subscribePrivateImages(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}
if (typeof window !== 'undefined')
  window.addEventListener(SESSION_SCOPE_RESET_EVENT, () => {
    validators.clear();
    invalidatePrivateImages();
  });

export function acquirePrivateImage(path: string) {
  const key = `${revision}:${path}`;
  let entry = entries.get(key);
  if (!entry) {
    const epoch = revision;
    const controller = new AbortController();
    entry = { users: 0, controller, promise: Promise.resolve('') };
    const current = entry;
    current.promise = authFetch(path, { signal: controller.signal, cache: 'no-store' }).then(async response => {
      if (!response.ok) throw new Error('Private image unavailable');
      const blob = await response.blob();
      if (epoch !== revision || controller.signal.aborted) throw new Error('Obsolete private image');
      const maximum = /\/api\/cdn\/file\//i.test(path) ? 52_428_800 : 10 * 1024 * 1024;
      if (!/^image\/(png|jpeg|gif|webp)$/i.test(blob.type) || blob.size > maximum)
        throw new Error('Invalid private image');
      current.url = URL.createObjectURL(blob);
      return current.url;
    });
    entries.set(key, current);
  }
  entry.users++;
  const current = entry;
  return {
    promise: current.promise,
    release: () => {
      current.users--;
      if (current.users === 0) {
        current.controller.abort();
        if (current.url) URL.revokeObjectURL(current.url);
        if (entries.get(key) === current) entries.delete(key);
      }
    },
  };
}
