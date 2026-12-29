import { queryClient } from '../query/queryClient';

export const SESSION_SCOPE_RESET_EVENT = 'taskrite:session-scope-reset';
let version = 0;
export function getSessionScopeVersion() {
  return version;
}
export function resetSessionScope() {
  version += 1;
  void queryClient.cancelQueries();
  queryClient.clear();
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SESSION_SCOPE_RESET_EVENT));
}
