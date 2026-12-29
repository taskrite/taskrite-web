import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, matchPath } from 'react-router-dom';
import { APP_NAME, CustomerTicketPortal, routeTitles } from './routes/routeConfig';
import { LoginRedirect, RouteGateLoading } from './routes/routeGuards';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { isSaaSDeployment } from '../config/deployment';
import { ProductProvider, useProduct } from '../context/ProductContext';
import { LanguageProvider, useI18n } from '../context/LanguageContext';
import { translate } from '../i18n';
import { NotificationProvider, NotificationToaster } from '../context/NotificationContext';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { AppDialogProvider } from '../context/AppDialogContext';
import { WorkspaceExperienceProvider } from '../context/WorkspaceExperienceContext';
import Login from '../features/auth/pages/Login';
import { getAppInstanceId, recordNavigationLifecycle } from '../lib/diagnostics/navigationDiagnostics';
import '../styles/navigationShell.css';
import { RouteRecoveryBoundary } from './layout/RouteRecoveryBoundary';
import { TooltipLayer } from '../components/ui/TooltipLayer';
import { lazyWithRecovery } from '../lib/browser/lazyWithRecovery';
import { useWorkspaceAsyncScope } from '../hooks/useAsyncScope';

// Keep the existing provider/authorization order and Suspense fallback. Public login
// does not need workspace navigation, drawers, or the other public route screens.
const AuthenticatedWorkspace = lazyWithRecovery(() => import('./layout/AuthenticatedWorkspace'));
const Register = lazyWithRecovery(() => import('../features/auth/pages/Register'));
const AcceptInvite = lazyWithRecovery(() => import('../features/auth/pages/AcceptInvite'));
const VerifyEmail = lazyWithRecovery(() => import('../features/auth/pages/VerifyEmail'));

function PageTitleManager() {
  const location = useLocation();
  const { locale, t } = useI18n();

  React.useEffect(() => {
    const match = routeTitles.find(({ path }) => matchPath({ path, end: true }, location.pathname));
    // Unknown paths render the not-found screen, so the tab should say so instead of only the product name.
    const pageTitle = match
      ? match.title({ locale, t }) || APP_NAME
      : translate(locale, 'ui.routeGuards.unavailableNotFoundTitle');

    document.title = pageTitle === APP_NAME ? APP_NAME : `${pageTitle} | ${APP_NAME}`;
  }, [locale, location.pathname, t]);

  return null;
}

function WorkspaceNotifications({ children }: { children: React.ReactNode }) {
  const { key } = useWorkspaceAsyncScope();
  return <NotificationProvider scopeKey={key}>{children}</NotificationProvider>;
}

function InnerApp() {
  const { user, authStatus } = useAuth();
  const isAuthenticated = authStatus === 'authenticated' && Boolean(user);
  const isAuthLoading = authStatus === 'loading';

  React.useEffect(() => {
    recordNavigationLifecycle('InnerApp-mounted', { appInstanceId: getAppInstanceId() });
    return () => recordNavigationLifecycle('InnerApp-unmounted', { appInstanceId: getAppInstanceId() });
  }, []);

  React.useEffect(() => {
    recordNavigationLifecycle('auth-status-changed', {
      authStatus,
      authenticated: isAuthenticated,
    });
  }, [authStatus, isAuthenticated]);

  if (isAuthLoading) {
    return <RouteGateLoading title={APP_NAME} />;
  }

  return (
    <ProductProvider>
      <WorkspaceNotifications>
        <WorkspaceExperienceProvider>
          <WorkspaceDialogs>
            <PageTitleManager />
            <NotificationToaster />
            <TooltipLayer />
            <RouteRecoveryBoundary>
              <React.Suspense fallback={<RouteGateLoading />}>
                <Routes>
                  <Route path="/login" element={<Login />} />
                  <Route
                    path="/register"
                    element={isSaaSDeployment ? <Register /> : <Navigate to="/login" replace />}
                  />
                  <Route path="/accept-invite" element={<AcceptInvite />} />
                  <Route path="/verify-email" element={<VerifyEmail />} />
                  <Route path="/customer-portal/:accessKey" element={<CustomerTicketPortal />} />
                  {isAuthenticated && <Route path="/*" element={<AuthenticatedWorkspace />} />}
                  {!isAuthenticated && <Route path="*" element={<LoginRedirect />} />}
                </Routes>
              </React.Suspense>
            </RouteRecoveryBoundary>
          </WorkspaceDialogs>
        </WorkspaceExperienceProvider>
      </WorkspaceNotifications>
    </ProductProvider>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LanguageProvider initialLocale="en">
          <Router>
            <InnerApp />
          </Router>
        </LanguageProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

function WorkspaceDialogs({ children }: { children: React.ReactNode }) {
  const { user, authStatus } = useAuth();
  const { currentProductId, currentAccountId } = useProduct();
  const { theme } = useTheme();
  const { locale } = useI18n();
  const location = useLocation();
  return (
    <AppDialogProvider
      theme={theme}
      locale={locale}
      scopeKey={JSON.stringify([user?.userId, authStatus, currentAccountId, currentProductId, location.key])}
    >
      {children}
    </AppDialogProvider>
  );
}

export default App;
