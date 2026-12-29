import type { Location } from 'react-router-dom';

const HOME = '/';
/** An app path: one leading slash. "//host" and "/\host" would leave the app. */
const INTERNAL_PATH = /^\/(?![/\\])/;

/** Router state for the sign-in page, so that it can lead back to the page that was asked for. */
export const loginStateFrom = ({ pathname, search, hash }: Pick<Location, 'pathname' | 'search' | 'hash'>) => ({
  returnTo: `${pathname}${search}${hash}`,
});

/** Where to go after sign-in: the page that was asked for, if it is one of the app's own. */
export function loginReturnPath(state: unknown): string {
  const returnTo = (state as { returnTo?: unknown } | null)?.returnTo;
  return typeof returnTo === 'string' && INTERNAL_PATH.test(returnTo) ? returnTo : HOME;
}
