import React from 'react';
import { useAuth } from '@/context/AuthContext';
import { getSessionScopeVersion, SESSION_SCOPE_RESET_EVENT } from '@/lib/auth/sessionScope';
import { canUseEntitlement, type EntitlementAccessOptions } from '@/features/entitlements';
import {
  getCachedPluginAccessSnapshot,
  loadPluginAccessSnapshot,
  PLUGIN_ACCESS_CHANGED_EVENT,
} from '../api/pluginAccessCache';

function subscribeScope(notify: () => void) {
  window.addEventListener(SESSION_SCOPE_RESET_EVENT, notify);
  return () => window.removeEventListener(SESSION_SCOPE_RESET_EVENT, notify);
}

export function usePluginFeatureAccess(pluginKey: string, options: EntitlementAccessOptions = {}) {
  const { authStatus, user } = useAuth();
  // ProductProvider changes scope in a layout effect. React rechecks this store
  // when subscribing, including a reset between render and passive effects.
  const scopeVersion = React.useSyncExternalStore(subscribeScope, getSessionScopeVersion, getSessionScopeVersion);
  const includeInstalledFallback = Boolean(options.includeInstalledFallback);
  const identity = `${user?.userId ?? ''}:${pluginKey}:${includeInstalledFallback}`;
  const cachedSnapshot = React.useMemo(() => getCachedPluginAccessSnapshot(), []);
  const getAccess = React.useMemo(
    () =>
      (
        accessItems: NonNullable<typeof cachedSnapshot>['accessItems'],
        installItems: NonNullable<typeof cachedSnapshot>['installItems'],
      ) =>
        canUseEntitlement(accessItems, installItems, pluginKey, { includeInstalledFallback }),
    [includeInstalledFallback, pluginKey],
  );
  const [access, setAccess] = React.useState(() => ({
    loading: !cachedSnapshot,
    allowed: Boolean(cachedSnapshot && getAccess(cachedSnapshot.accessItems, cachedSnapshot.installItems)),
    identity,
    scopeVersion,
  }));

  React.useEffect(() => {
    if (!pluginKey || authStatus !== 'authenticated') return;
    let cancelled = false;
    let generation = 0;

    async function load() {
      const request = ++generation;
      setAccess({ loading: true, allowed: false, identity, scopeVersion });
      try {
        const snapshot = await loadPluginAccessSnapshot();

        if (!cancelled && request === generation && scopeVersion === getSessionScopeVersion()) {
          setAccess({
            loading: false,
            allowed: getAccess(snapshot.accessItems, snapshot.installItems),
            identity,
            scopeVersion,
          });
        }
      } catch {
        if (!cancelled && request === generation && scopeVersion === getSessionScopeVersion()) {
          setAccess({ loading: false, allowed: false, identity, scopeVersion });
        }
      }
    }

    load();
    window.addEventListener(PLUGIN_ACCESS_CHANGED_EVENT, load);
    return () => {
      cancelled = true;
      window.removeEventListener(PLUGIN_ACCESS_CHANGED_EVENT, load);
    };
  }, [authStatus, getAccess, identity, scopeVersion, pluginKey]);

  const current = access.identity === identity && access.scopeVersion === getSessionScopeVersion();
  return {
    loading:
      Boolean(pluginKey) &&
      (authStatus === 'loading' || (authStatus === 'authenticated' && (!current || access.loading))),
    hasAccess: Boolean(pluginKey) && authStatus === 'authenticated' && current && access.allowed,
  };
}
