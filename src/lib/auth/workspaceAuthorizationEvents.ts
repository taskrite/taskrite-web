// Invalidation metadata only; receivers always obtain new authorization from the API.
export const WORKSPACE_AUTHORIZATION_CHANGED_EVENT = 'taskrite:workspace-authorization-changed';
export function notifyWorkspaceAuthorizationChanged(productId?: number) {
  window.dispatchEvent(new CustomEvent(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, { detail: { productId } }));
}
