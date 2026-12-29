import React from 'react';
import { Navigate, useLocation, matchPath } from 'react-router-dom';
import TopNavigation from './TopNavigation';
import Sidebar from './sidebar/Sidebar';
import GlobalTaskDetailDrawer from '@/features/task-management/components/detail/GlobalTaskDetailDrawer';
import GlobalTicketDetailDrawer from '@/features/support-tickets/components/detail/GlobalTicketDetailDrawer';
import { useProduct } from '@/context/ProductContext';
import { useSidebarCollapse } from '@/context/SidebarContext';
import { useTheme } from '@/context/ThemeContext';
import { isSaaSDeployment } from '@/config/deployment';
import { recordNavigationLifecycle } from '@/lib/diagnostics/navigationDiagnostics';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useI18n } from '@/context/LanguageContext';
import { AppRoutes } from '../routes/AppRoutes';
import { RouteGateLoading, WorkspaceOverlayBoundary } from '../routes/routeGuards';
import { RouteRecoveryBoundary } from './RouteRecoveryBoundary';
import { useRouteScope } from './useRouteScope';

export default function ResponsiveLayout() {
  const [mobileSidebarOpen, setMobileSidebarOpen] = React.useState(false);
  const { hasProducts, loadError, isLoading: isProductLoading } = useProduct();
  const { isCollapsed } = useSidebarCollapse();
  const { theme } = useTheme();
  const { t } = useI18n();
  const location = useLocation();
  const openGlobalSearch = () => window.dispatchEvent(new Event('open-global-search'));
  const closeMobileSidebar = React.useCallback(() => setMobileSidebarOpen(false), []);

  const sidebarMargin = isCollapsed ? 'md:ml-16' : 'md:ml-[232px]';
  const workspace = getWorkspaceStyles(theme);
  const canAccessWithoutProduct =
    Boolean(matchPath('/crm/products/:productId?', location.pathname)) || location.pathname === '/product-management';
  const isChatRoute = location.pathname === '/crm/chat';
  const { scopeKey: routeResetKey, isWrongScope, landing } = useRouteScope();

  React.useEffect(() => {
    recordNavigationLifecycle('ResponsiveLayout-mounted', { routeResetKey });
    return () => recordNavigationLifecycle('ResponsiveLayout-unmounted', { routeResetKey });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount/unmount diagnostics: logs the key the layout mounted with
  }, []);

  React.useEffect(() => {
    recordNavigationLifecycle('ResponsiveLayout-scope-changed', { routeResetKey });
  }, [routeResetKey]);

  if (!isSaaSDeployment && !isProductLoading && !loadError && !hasProducts && !canAccessWithoutProduct) {
    return <Navigate to="/crm/products" replace />;
  }

  return (
    <>
      <a href="#app-main" className="tr-skip-link">
        {t('common.skipToContent')}
      </a>
      <TopNavigation
        mobileSidebarOpen={mobileSidebarOpen}
        onMenuOpen={() => setMobileSidebarOpen(true)}
        onSearchOpen={openGlobalSearch}
      />
      <div className="hidden md:block w-0">
        <Sidebar mode="desktop" />
      </div>
      {mobileSidebarOpen && <Sidebar mode="mobile-overlay" open={mobileSidebarOpen} onClose={closeMobileSidebar} />}
      <main
        id="app-main"
        tabIndex={-1}
        className={`app-workspace relative flex-1 pt-14 transition-[margin] duration-200 motion-reduce:transition-none ${isChatRoute ? 'overflow-hidden' : 'overflow-auto modern-scroll'} ${sidebarMargin} ${workspace.pageBg}`}
      >
        <RouteRecoveryBoundary>
          <React.Suspense fallback={<RouteGateLoading />}>
            {isWrongScope ? <Navigate to={landing} replace /> : <AppRoutes key={routeResetKey} />}
          </React.Suspense>
        </RouteRecoveryBoundary>
        {!isWrongScope && (
          <WorkspaceOverlayBoundary>
            <GlobalTaskDetailDrawer />
            <GlobalTicketDetailDrawer />
          </WorkspaceOverlayBoundary>
        )}
      </main>
    </>
  );
}
