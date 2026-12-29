import React from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useProduct } from '@/context/ProductContext';
import { getSessionScopeVersion, SESSION_SCOPE_RESET_EVENT } from '@/lib/auth/sessionScope';
import { acquireAuthorizationShield, shieldHost, shieldOwner, subscribeToShield } from '@/lib/auth/authorizationShield';
import './authorizationBoundary.css';

function subscribe(notify: () => void) {
  window.addEventListener(SESSION_SCOPE_RESET_EVENT, notify);
  return () => window.removeEventListener(SESSION_SCOPE_RESET_EVENT, notify);
}

export function useAuthorizationScope() {
  const { user } = useAuth();
  const { currentAccountId, currentProductId } = useProduct();
  const { pathname } = useLocation();
  const version = React.useSyncExternalStore(subscribe, getSessionScopeVersion, getSessionScopeVersion);
  return `${user?.userId}:${currentAccountId}:${currentProductId}:${version}:${pathname}`;
}

// Retain only an already admitted subtree in the exact same security scope.
// Pending content is hidden, inert and absent from the accessibility tree.
export function AuthorizationBoundary({
  scope,
  status,
  fallback,
  children,
}: {
  scope: string;
  status: 'allowed' | 'pending' | 'denied';
  fallback: React.ReactNode;
  children: React.ReactNode;
}) {
  const admitted = React.useRef<string | null>(null);
  const id = React.useId();
  const owner = React.useSyncExternalStore(subscribeToShield, shieldOwner, () => null);
  React.useLayoutEffect(() => {
    if (status === 'allowed') admitted.current = scope;
    else if (status === 'denied' || admitted.current !== scope) admitted.current = null;
  }, [scope, status]);
  React.useLayoutEffect(() => (status === 'pending' ? acquireAuthorizationShield(id) : undefined), [id, scope, status]);
  const keep = status === 'allowed' || (status === 'pending' && admitted.current === scope);
  const retainedPending = status === 'pending' && keep;
  return (
    <div data-authorization-boundary="" style={retainedPending ? { position: 'relative' } : { display: 'contents' }}>
      {status !== 'allowed' && (
        <div
          data-authorization-fallback=""
          style={retainedPending ? { position: 'absolute', inset: 0, overflow: 'auto' } : { display: 'contents' }}
        >
          {fallback}
        </div>
      )}
      {status === 'pending' && owner === id && shieldHost() && createPortal(fallback, shieldHost()!)}
      {keep && (
        <div
          key={scope}
          inert={status !== 'allowed'}
          aria-hidden={status !== 'allowed' ? true : undefined}
          style={status === 'allowed' ? { display: 'contents' } : { opacity: 0, pointerEvents: 'none' }}
          data-authorization-content=""
        >
          {children}
        </div>
      )}
    </div>
  );
}
