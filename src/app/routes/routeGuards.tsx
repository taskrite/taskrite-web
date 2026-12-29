import { translate } from '@/i18n';
import React from 'react';
import { useEnterpriseUserManagementAccess } from '@/hooks/useEnterpriseUserManagementAccess';
import { Link, Navigate, useLocation } from 'react-router-dom';

import EnterpriseState from '@/components/feedback/EnterpriseState';
import ProductGuard from './ProductGuard';
import { AuthorizationBoundary, useAuthorizationScope } from '@/components/feedback/AuthorizationBoundary';
import { useProduct } from '@/context/ProductContext';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { isEnterpriseDeployment } from '@/config/deployment';
import { useCustomerTicketPluginAccess } from '@/features/entitlements/hooks/useCustomerTicketPluginAccess';
import { loginStateFrom } from '@/features/auth/utils/loginReturn';
import { Billing, Checkout, CustomerTicketReporting, DashboardV2, UserManagement } from './routeConfig';

export function RouteGateLoading({ title }: { title?: string }) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const loadingLabel = t('common.loading');

  return (
    <div
      className={`min-h-[40vh] flex items-center justify-center px-4 py-10 ${theme === 'dark' ? 'bg-slate-900' : 'bg-transparent'}`}
    >
      <div className="w-full max-w-xl">
        <EnterpriseState variant="loading" title={title || loadingLabel} description={loadingLabel} compact />
      </div>
    </div>
  );
}

export type RouteUnavailableReason = 'permission' | 'notFound';

type AuthorizationStatus = React.ComponentProps<typeof AuthorizationBoundary>['status'];

const UNAVAILABLE_KEYS: Record<RouteUnavailableReason, string> = {
  permission: 'unavailablePermission',
  notFound: 'unavailableNotFound',
};

/** Explains why a route cannot be shown instead of silently redirecting to the dashboard. */
export function RouteUnavailable({ reason }: { reason: RouteUnavailableReason }) {
  const { locale } = useI18n();
  const key = `ui.routeGuards.${UNAVAILABLE_KEYS[reason]}`;
  const title = translate(locale, `${key}Title`);
  const description = translate(locale, `${key}Description`);
  return (
    <section className="mx-auto max-w-2xl px-4 py-10" data-testid={`route-unavailable-${reason}`}>
      <EnterpriseState
        variant="empty"
        headingLevel={1}
        title={title}
        description={description}
        actions={
          <Link to="/" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white">
            {translate(locale, 'ui.routeGuards.backToDashboard')}
          </Link>
        }
      />
    </section>
  );
}

/** Sends a signed-out visitor to the sign-in page, which leads back to the page that was asked for. */
export function LoginRedirect() {
  const location = useLocation();
  return <Navigate to="/login" replace state={loginStateFrom(location)} />;
}

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { authStatus } = useAuth();

  if (authStatus === 'loading') return <RouteGateLoading title="TaskRite" />;
  if (authStatus === 'unauthenticated') return <LoginRedirect />;

  return <>{children}</>;
}

export function RestrictedSupportRedirect({ children }: { children: React.ReactNode }) {
  const { isRestrictedSupportUser } = useWorkspaceExperience();
  return (
    <WorkspaceGate allowed={!isRestrictedSupportUser} denied={<Navigate to="/crm/support-tickets" replace />}>
      {children}
    </WorkspaceGate>
  );
}

function WorkspaceAccessError({ onRetry }: { onRetry: () => void }) {
  const { locale } = useI18n();
  return (
    <EnterpriseState
      variant="error"
      title={locale === 'tr' ? 'Çalışma alanı doğrulanamadı' : 'Workspace access could not be verified'}
      actions={
        <button type="button" onClick={onRetry}>
          {locale === 'tr' ? 'Tekrar dene' : 'Retry'}
        </button>
      }
    />
  );
}

/** Shows the children only while access is verified; otherwise a retry notice, a loading state or `denied`. */
function AccessGate({
  failed,
  pending,
  allowed,
  denied,
  onRetry,
  children,
}: {
  failed: boolean;
  pending: boolean;
  allowed: boolean;
  denied: React.ReactNode;
  onRetry: () => void;
  children: React.ReactNode;
}) {
  const scope = useAuthorizationScope();
  let status: AuthorizationStatus = allowed ? 'allowed' : 'denied';
  let fallback = denied;
  if (failed) {
    status = 'denied';
    fallback = <WorkspaceAccessError onRetry={onRetry} />;
  } else if (pending) {
    status = 'pending';
    fallback = <RouteGateLoading />;
  }
  return (
    <AuthorizationBoundary scope={scope} status={status} fallback={fallback}>
      {children}
    </AuthorizationBoundary>
  );
}

function WorkspaceGate({
  children,
  allowed = true,
  pending = false,
  denied = <RouteUnavailable reason="permission" />,
}: {
  children: React.ReactNode;
  allowed?: boolean;
  pending?: boolean;
  denied?: React.ReactNode;
}) {
  const { isLoading, accessError, retryAuthorization } = useWorkspaceExperience();
  const { loadError, accountsError, refreshProducts, refreshAccounts } = useProduct();
  return (
    <AccessGate
      failed={Boolean(accessError || loadError || accountsError)}
      pending={isLoading || pending}
      allowed={allowed}
      denied={denied}
      onRetry={() => {
        retryAuthorization();
        void refreshProducts();
        void refreshAccounts();
      }}
    >
      {children}
    </AccessGate>
  );
}

// Global body portals live outside the route guard's DOM tree and must close on denial too.
export function WorkspaceOverlayBoundary({ children }: { children: React.ReactNode }) {
  const { isLoading, accessError } = useWorkspaceExperience();
  const { currentProductId, loadError, accountsError } = useProduct();
  const scope = useAuthorizationScope();
  const failed = accessError || loadError || accountsError;
  return (
    <AuthorizationBoundary
      scope={scope}
      status={failed ? 'denied' : isLoading ? 'pending' : currentProductId ? 'allowed' : 'denied'}
      fallback={isLoading && !failed ? <RouteGateLoading /> : null}
    >
      {children}
    </AuthorizationBoundary>
  );
}

export function SupportLandingRoute() {
  return (
    <WorkspaceGate>
      <ProductGuard>
        <DashboardV2 />
      </ProductGuard>
    </WorkspaceGate>
  );
}

export function DashboardV2PreviewRoute() {
  return <SupportLandingRoute />;
}

export function SystemUserManagementRoute() {
  const access = useEnterpriseUserManagementAccess();
  if (access.loading) return <RouteGateLoading />;
  return access.hasAccess ? <UserManagement /> : <RouteUnavailable reason="permission" />;
}

function BillingOwnerGate({ children }: { children: React.ReactNode }) {
  const {
    currentAccountId,
    canManageBilling,
    isLoading,
    accountsLoading,
    loadError,
    accountsError,
    refreshAccounts,
    refreshProducts,
  } = useProduct();
  return (
    <AccessGate
      failed={Boolean(loadError || accountsError)}
      pending={Boolean(isLoading || accountsLoading)}
      allowed={Boolean(currentAccountId) && canManageBilling === true}
      denied={<Navigate to="/crm/products" replace />}
      onRetry={() => {
        void refreshAccounts();
        void refreshProducts();
      }}
    >
      {children}
    </AccessGate>
  );
}

export function BillingRoute() {
  return (
    <BillingOwnerGate>
      <Billing />
    </BillingOwnerGate>
  );
}

export function CheckoutRoute() {
  if (!isEnterpriseDeployment) return <Navigate to="/crm/billing" replace />;
  return (
    <BillingOwnerGate>
      <Checkout />
    </BillingOwnerGate>
  );
}

export function CustomerTicketRoute() {
  const { loading, hasAccess } = useCustomerTicketPluginAccess();
  const { isRestrictedSupportUser, canAccessSmtpSettings } = useWorkspaceExperience();

  return (
    <WorkspaceGate
      pending={loading}
      allowed={hasAccess && (isRestrictedSupportUser || canAccessSmtpSettings)}
      denied={<CustomerPortalUnavailable />}
    >
      <ProductGuard>
        <CustomerTicketReporting />
      </ProductGuard>
    </WorkspaceGate>
  );
}

function CustomerPortalUnavailable() {
  const { locale } = useI18n();
  return (
    <section className="mx-auto max-w-2xl px-4 py-10" data-testid="customer-portal-unavailable">
      <EnterpriseState
        variant="empty"
        headingLevel={1}
        title={translate(locale, 'ui.routeGuards.customerPortalUnavailable')}
        description={translate(locale, 'ui.routeGuards.currentWorkspacePlanDoes')}
        actions={
          <Link to="/" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white">
            {translate(locale, 'ui.routeGuards.backWorkspace')}
          </Link>
        }
      />
    </section>
  );
}
