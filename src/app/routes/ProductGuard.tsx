import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AuthorizationBoundary, useAuthorizationScope } from '@/components/feedback/AuthorizationBoundary';
import EnterpriseState from '@/components/feedback/EnterpriseState';
import { isSaaSDeployment } from '@/config/deployment';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { translate } from '@/i18n';

type Blocker = 'loading' | 'failed' | 'no-workspace' | 'empty-workspace' | 'no-selection' | 'no-products';

const ACTION_CLASS = 'rounded-md bg-blue-600 px-4 py-2 text-white';

/** What keeps the person from a product page, most fundamental reason first; null when a product is open. */
function useProductBlocker(): Blocker | null {
  const {
    hasProducts,
    isLoading,
    loadError,
    selectionRequired,
    accountsLoading,
    accountsError,
    currentAccountId,
    currentProductId,
    products,
  } = useProduct();
  const { isLoading: permissionLoading, accessError } = useWorkspaceExperience();

  if (isLoading || accountsLoading || permissionLoading) return 'loading';
  if (loadError || accountsError || accessError) return 'failed';
  if (isSaaSDeployment && !currentAccountId) return 'no-workspace';
  if (isSaaSDeployment && !currentProductId && !products.some(product => product.accountId === currentAccountId)) {
    return 'empty-workspace';
  }
  if (selectionRequired) return 'no-selection';
  return hasProducts ? null : 'no-products';
}

function WorkspaceLoadFailure() {
  const { loadError, accountsLoadError, refreshProducts, refreshAccounts } = useProduct();
  const { locale } = useI18n();
  const error = loadError || accountsLoadError;

  let title = translate(locale, 'ui.productGuard.productsCouldNotLoaded');
  let description = translate(locale, 'ui.productGuard.workspaceProductAccessCould');
  if (error === 'forbidden' || error === 'unauthorized') {
    title = translate(locale, 'ui.productGuard.accessDenied');
    description = translate(
      locale,
      error === 'forbidden' ? 'ui.productGuard.doNotHaveAccess' : 'ui.productGuard.pleaseSignAgain',
    );
  }

  return (
    <EnterpriseState
      variant="error"
      title={title}
      description={description}
      actions={
        <button
          onClick={() => {
            void refreshProducts();
            void refreshAccounts();
          }}
          className={ACTION_CLASS}
        >
          {translate(locale, 'ui.productGuard.retry')}
        </button>
      }
    />
  );
}

function EmptyWorkspace() {
  const { canCreateAccountProduct } = useProduct();
  const { locale } = useI18n();
  const navigate = useNavigate();
  return (
    <EnterpriseState
      variant="empty"
      title={translate(locale, 'ui.productGuard.noProductsAvailable')}
      description={translate(
        locale,
        canCreateAccountProduct
          ? 'ui.productGuard.canCreateProductProduct'
          : 'ui.productGuard.askWorkspaceAdministratorProduct',
      )}
      actions={
        canCreateAccountProduct && (
          <button type="button" onClick={() => navigate('/crm/products')} className={ACTION_CLASS}>
            {translate(locale, 'ui.productGuard.productManagement')}
          </button>
        )
      }
    />
  );
}

function BlockerNotice({ blocker }: { blocker: Blocker }) {
  const { locale } = useI18n();
  const navigate = useNavigate();
  switch (blocker) {
    case 'loading':
      return <EnterpriseState variant="loading" title={translate(locale, 'ui.productGuard.loadingProducts')} />;
    case 'failed':
      return <WorkspaceLoadFailure />;
    case 'no-workspace':
      return (
        <EnterpriseState
          variant="empty"
          title={translate(locale, 'ui.productGuard.chooseWorkspace')}
          description={translate(locale, 'ui.productGuard.selectWorkspaceAccessTeams')}
        />
      );
    case 'empty-workspace':
      return <EmptyWorkspace />;
    case 'no-selection':
      return (
        <EnterpriseState
          variant="empty"
          title={translate(locale, 'ui.productGuard.chooseProduct')}
          description={translate(locale, 'ui.productGuard.selectProductWorkspaceContinue')}
        />
      );
    case 'no-products':
      return (
        <EnterpriseState
          variant="empty"
          title={translate(locale, 'ui.productGuard.firstWorkspace')}
          actions={
            <button onClick={() => navigate('/crm/products')} className={ACTION_CLASS}>
              {translate(locale, 'ui.productGuard.openWorkspaces')}
            </button>
          }
        />
      );
  }
}

function boundaryStatus(blocker: Blocker | null) {
  if (!blocker) return 'allowed';
  return blocker === 'loading' ? 'pending' : 'denied';
}

export const ProductGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { hasProducts, isLoading, loadError } = useProduct();
  const scope = useAuthorizationScope();
  const navigate = useNavigate();
  const location = useLocation();
  const blocker = useProductBlocker();

  React.useEffect(() => {
    if (
      !isSaaSDeployment &&
      !isLoading &&
      !loadError &&
      !hasProducts &&
      location.pathname !== '/crm/products' &&
      location.pathname !== '/product-management'
    ) {
      navigate('/crm/products', { replace: true });
    }
  }, [hasProducts, navigate, location.pathname, isLoading, loadError]);

  return (
    <AuthorizationBoundary
      scope={scope}
      status={boundaryStatus(blocker)}
      fallback={blocker && <BlockerNotice blocker={blocker} />}
    >
      {children}
    </AuthorizationBoundary>
  );
};
export default ProductGuard;
