import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { isEnterpriseDeployment } from '../config/deployment';
import API_URLS from '../config/apiConfig';
import { authFetch } from '../lib/api/apiClient';
import { getSessionScopeVersion, SESSION_SCOPE_RESET_EVENT } from '../lib/auth/sessionScope';

export function useEnterpriseUserManagementAccess() {
  const { user } = useAuth();
  const userId = user?.userId;
  const [state, setState] = useState({ userId, allowed: false, loading: true });
  useEffect(() => {
    let cancelled = false;
    let revision = 0;
    const controller = new AbortController();
    const check = async () => {
      const current = ++revision;
      const scope = getSessionScopeVersion();
      setState({ userId, allowed: false, loading: isEnterpriseDeployment && Boolean(userId) });
      if (!isEnterpriseDeployment || !userId) return;
      try {
        const response = await authFetch(`${API_URLS.baseurl}/api/user-management/users/access`, {
          signal: controller.signal,
        });
        const data = response.ok ? await response.json() : null;
        if (!cancelled && current === revision && scope === getSessionScopeVersion()) {
          setState({ userId, allowed: data?.canManageUsers === true, loading: false });
        }
      } catch {
        if (!cancelled && current === revision) setState({ userId, allowed: false, loading: false });
      }
    };
    const refresh = () => {
      void check();
    };
    void check();
    window.addEventListener('focus', refresh);
    window.addEventListener(SESSION_SCOPE_RESET_EVENT, refresh);
    return () => {
      cancelled = true;
      controller.abort();
      window.removeEventListener('focus', refresh);
      window.removeEventListener(SESSION_SCOPE_RESET_EVENT, refresh);
    };
  }, [userId]);
  return {
    loading: Boolean(isEnterpriseDeployment && userId && (state.userId !== userId || state.loading)),
    hasAccess: Boolean(isEnterpriseDeployment && userId && state.userId === userId && state.allowed),
  };
}
