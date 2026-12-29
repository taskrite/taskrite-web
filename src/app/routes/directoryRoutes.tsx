import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ProductDepartmentManagement, ProductManagement } from './routeConfig';
import { useProduct } from '@/context/ProductContext';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useI18n } from '@/context/LanguageContext';
import { parseEntityId } from '@/hooks/useDirectoryNavigation';
import DirectoryDetailState from '@/features/product-management/components/DirectoryDetailState';
import { AuthorizationBoundary, useAuthorizationScope } from '@/components/feedback/AuthorizationBoundary';
import { isSaaSDeployment } from '@/config/deployment';
import { useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';

// Entity/scope keys isolate outstanding detail requests and modal state across navigation.
export function ProductDirectoryRoute() {
  const { productId } = useParams();
  const { currentAccountId, isLoading, accountsLoading, loadError, accountsError, refreshProducts, refreshAccounts } =
    useProduct();
  const { user } = useAuth();
  const { theme } = useTheme();
  const { isLoading: accessLoading, accessError } = useWorkspaceExperience();
  const scope = useAuthorizationScope();
  const pending = isLoading || (isSaaSDeployment && accountsLoading) || accessLoading;
  const failed = loadError || accountsError || accessError;
  return (
    <AuthorizationBoundary
      scope={scope}
      status={pending ? 'pending' : failed ? 'denied' : 'allowed'}
      fallback={
        <DirectoryDetailState
          theme={theme}
          status={
            pending ? 'loading' : loadError === 'forbidden' || loadError === 'unauthorized' ? 'forbidden' : 'error'
          }
          onRetry={() => {
            void refreshProducts();
            void refreshAccounts();
          }}
        />
      }
    >
      <ProductManagement key={`${user?.userId}:${currentAccountId}:${productId ?? 'directory'}`} />
    </AuthorizationBoundary>
  );
}

export function DepartmentDirectoryRoute() {
  const { workspaceProductId, departmentId } = useParams();
  const { products, currentProductId, setCurrentProduct, isLoading } = useProduct();
  const { theme } = useTheme();
  const { t } = useI18n();
  const { user } = useAuth();
  const productId = parseEntityId(workspaceProductId);
  const accessibleProduct = products.find(product => product.id === productId);
  React.useEffect(() => {
    if (workspaceProductId && !isLoading && accessibleProduct && currentProductId !== productId) {
      setCurrentProduct(accessibleProduct.id);
    }
  }, [workspaceProductId, isLoading, accessibleProduct, currentProductId, productId, setCurrentProduct]);

  if (workspaceProductId && (!productId || isLoading || !accessibleProduct || currentProductId !== productId)) {
    return (
      <div className="enterprise-admin p-4 sm:p-6">
        <Link to="/crm/departments" className="admin-back">
          <span aria-hidden="true">←</span>
          {t('enterpriseUi.detail.backDepartments')}
        </Link>
        <DirectoryDetailState
          theme={theme}
          status={!productId ? 'not-found' : isLoading || accessibleProduct ? 'loading' : 'forbidden'}
          onRetry={() => undefined}
        />
      </div>
    );
  }
  return <ProductDepartmentManagement key={`${user?.userId}:${currentProductId}:${departmentId ?? 'directory'}`} />;
}
