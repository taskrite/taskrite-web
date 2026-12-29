import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { isSaaSDeployment } from '@/config/deployment';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import type { DetailStatus } from '../api/directoryDetail';
import type { Product } from '../types';
import type { ProductManagementCopy } from '../utils/productManagementCopy';
import { ProductIcon } from './ProductIcon';
import { EmptyStateCard } from './ProductManagementUi';

const SKELETON_CARDS = 3;

/** Product grid with its loading, error and empty states. */
export function ProductDirectoryList({
  products,
  loading,
  failure,
  canCreateProduct,
  copy,
  onRetry,
  onCreateProduct,
  children,
}: {
  products: Product[];
  loading: boolean;
  failure: DetailStatus | null;
  canCreateProduct: boolean;
  copy: ProductManagementCopy;
  onRetry: () => void;
  onCreateProduct: () => void;
  /** The catalog, shown when there is at least one product. */
  children: React.ReactNode;
}) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  const { currentAccountId } = useProduct();

  if (loading) {
    return (
      <div className="pm-product-grid" role="status" aria-label={copy.loading}>
        {Array.from({ length: SKELETON_CARDS }, (_, index) => (
          <div className="pm-grid-skeleton animate-pulse" key={index} />
        ))}
      </div>
    );
  }
  if (failure) {
    const accessDenied =
      locale === 'tr' ? 'Ürün kataloğuna erişim doğrulanamadı' : 'Product catalog access could not be verified';
    return (
      <EmptyStateCard
        theme={theme}
        title={failure === 'forbidden' ? accessDenied : copy.fetchFailed}
        description={
          locale === 'tr'
            ? 'Ürünleriniz yüklenemedi. Yeniden deneyin.'
            : 'Your products could not be loaded. Please try again.'
        }
        actionLabel={locale === 'tr' ? 'Tekrar dene' : 'Retry'}
        onAction={onRetry}
      />
    );
  }
  if (products.length === 0) {
    const withoutWorkspace = isSaaSDeployment && !currentAccountId;
    const noWorkspaceHint =
      locale === 'tr'
        ? 'İlk ürününüzü eklemek için bir çalışma alanı oluşturun veya mevcut bir çalışma alanına davet isteyin.'
        : 'Create a workspace before adding your first product, or ask for an invitation to an existing workspace.';
    const emptyWorkspaceHint =
      locale === 'tr'
        ? 'Seçili çalışma alanında erişebildiğiniz bir ürün bulunmuyor. Bu alana ürün ekleyebilir veya ekibinizden davet isteyebilirsiniz.'
        : 'You have no products in the selected workspace. Add a product here or ask your team for an invitation.';
    return (
      <div className="pm-empty">
        <ProductIcon name="product" />
        <h2>{copy.noProducts}</h2>
        <p>{withoutWorkspace ? noWorkspaceHint : emptyWorkspaceHint}</p>
        {canCreateProduct && (
          <EnterpriseButton theme={theme} variant="primary" type="button" onClick={onCreateProduct}>
            <ProductIcon name="plus" />
            {locale === 'tr' ? 'Yeni ürün' : 'New product'}
          </EnterpriseButton>
        )}
      </div>
    );
  }
  return <>{children}</>;
}
