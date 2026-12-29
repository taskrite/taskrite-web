import React from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useProduct } from '@/context/ProductContext';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getSessionScopeVersion, SESSION_SCOPE_RESET_EVENT } from '@/lib/auth/sessionScope';
import { AppErrorBoundary } from '@/components/feedback/AppErrorBoundary';

const subscribe = (notify: () => void) => {
  window.addEventListener(SESSION_SCOPE_RESET_EVENT, notify);
  return () => window.removeEventListener(SESSION_SCOPE_RESET_EVENT, notify);
};
export function RouteRecoveryBoundary({ children }: { children: React.ReactNode }) {
  const { user, authStatus } = useAuth();
  const { currentAccountId, currentProductId } = useProduct();
  const { locale } = useI18n();
  const { theme } = useTheme();
  const location = useLocation();
  const epoch = React.useSyncExternalStore(subscribe, getSessionScopeVersion, getSessionScopeVersion);
  // These identifiers only control local reset; diagnostics never receive them.
  const resetKey = JSON.stringify([user?.userId, authStatus, currentAccountId, currentProductId, epoch, location.key]);
  return (
    <AppErrorBoundary boundary="route" resetKey={resetKey} locale={locale} theme={theme}>
      {children}
    </AppErrorBoundary>
  );
}
