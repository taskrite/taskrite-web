import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { PageTrail } from '@/components/layout/EnterpriseShell';
import { isSaaSDeployment } from '@/config/deployment';
import { useI18n } from '@/context/LanguageContext';
import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { countLabel } from '@/lib/format/countLabel';
import type { ProductManagementCopy } from '../utils/productManagementCopy';
import { ProductIcon } from './ProductIcon';

export function ProductDirectoryHeader({
  productCount,
  invitationCount,
  canCreateProduct,
  productLimitMessage,
  copy,
  onShowInvitations,
  onCreateWorkspace,
  onCreateProduct,
}: {
  /** Null while the list is loading or could not be loaded. */
  productCount: number | null;
  invitationCount: number;
  canCreateProduct: boolean;
  /** Set when only the plan's product quota keeps the user from creating a product. */
  productLimitMessage: string | null;
  copy: ProductManagementCopy;
  onShowInvitations: () => void;
  onCreateWorkspace: () => void;
  onCreateProduct: () => void;
}) {
  const { theme } = useTheme();
  const { t, locale } = useI18n();
  const { currentAccountName, canCreateCompany } = useProduct();
  return (
    <header className="pm-page-heading">
      <div>
        <PageTrail
          theme={theme}
          items={[
            currentAccountName || (locale === 'tr' ? 'Çalışma alanı' : 'Workspace'),
            t('sidebar.productManagement'),
          ]}
        />
        <h1>{t('sidebar.productManagement')}</h1>
        <p>
          {productCount !== null
            ? countLabel(productCount, locale, { one: 'product', other: 'products', tr: 'ürün' })
            : locale === 'tr'
              ? 'Ürün kataloğu'
              : 'Product catalog'}
        </p>
      </div>
      <div className="pm-heading-actions">
        <button type="button" className="pm-button pm-button-secondary" onClick={onShowInvitations}>
          <ProductIcon name="invitations" />
          {copy.myInvitationsTab}
          <span className="pm-tab-count">{invitationCount}</span>
        </button>
        {isSaaSDeployment && canCreateCompany && (
          <button type="button" className="pm-button pm-button-secondary" onClick={onCreateWorkspace}>
            <ProductIcon name="plus" />
            {locale === 'tr' ? 'Yeni çalışma alanı' : 'New workspace'}
          </button>
        )}
        {canCreateProduct || productLimitMessage !== null ? (
          <EnterpriseButton
            theme={theme}
            variant="primary"
            type="button"
            onClick={onCreateProduct}
            disabled={!canCreateProduct}
            title={productLimitMessage ?? undefined}
          >
            <ProductIcon name="plus" />
            {locale === 'tr' ? 'Yeni ürün' : 'New product'}
          </EnterpriseButton>
        ) : null}
      </div>
    </header>
  );
}
