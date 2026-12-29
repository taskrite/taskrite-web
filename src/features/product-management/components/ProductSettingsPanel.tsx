import { EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { CustomerTicketSettingsPanel } from '@/features/customer-desk/components/CustomerTicketSettingsPanel';
import type { Product } from '../types';
import type { ProductManagementCopy } from '../utils/productManagementCopy';
import { ProductIcon } from './ProductIcon';
import { InfoTile, OperationalNote, SectionIntro } from './ProductManagementUi';
import { ProductManagerIdentity } from './ProductManagerIdentity';
import { ProductPanel, type ProductSection } from './ProductWorkspace';

export function ProductSettingsPanel({
  product,
  copy,
  onEdit,
  onSelectSection,
}: {
  product: Product;
  copy: ProductManagementCopy;
  onEdit: () => void;
  onSelectSection: (section: ProductSection) => void;
}) {
  const { theme } = useTheme();
  const { locale } = useI18n();
  return (
    <div className="pm-settings">
      <SectionIntro title={copy.settings} subtitle={copy.settingsSubtitle} theme={theme} />
      <ProductPanel title={locale === 'tr' ? 'Genel bilgiler' : 'General information'} icon="overview">
        <div className="pm-info-grid">
          <InfoTile theme={theme} label={copy.productName} value={product.name} />
          <InfoTile
            theme={theme}
            label={copy.manager}
            value={<ProductManagerIdentity product={product} theme={theme} />}
          />
        </div>
        <OperationalNote theme={theme} title={copy.description} body={product.description || '—'} />
        <div className="mt-4 flex justify-end">
          <button type="button" onClick={onEdit} className="pm-button pm-button-primary">
            <ProductIcon name="edit" />
            {copy.edit}
          </button>
        </div>
      </ProductPanel>
      <ProductPanel title={locale === 'tr' ? 'Ürün durumu' : 'Product status'} icon="product">
        <div className="pm-subsection-heading">
          <EnterpriseStatusBadge theme={theme} tone={product.status === 'active' ? 'success' : 'neutral'} dot>
            {product.status === 'active' ? copy.active : copy.inactive}
          </EnterpriseStatusBadge>
          <button type="button" onClick={onEdit} className="pm-button pm-button-secondary">
            {copy.edit}
          </button>
        </div>
      </ProductPanel>
      <CustomerTicketSettingsPanel
        productId={product.id}
        theme={theme}
        wrap={(children, title) => (
          <ProductPanel title={title} icon="settings">
            {children}
          </ProductPanel>
        )}
      />
      <ProductPanel title={locale === 'tr' ? 'Erişim yönetimi' : 'Access management'} icon="members">
        <p className="pm-panel-note">
          {locale === 'tr'
            ? 'Ürün üyelerinin rollerini ve mevcut izinlerini takım üyeleri sekmesinden yönetin.'
            : 'Manage product member roles and existing permissions in the team members tab.'}
        </p>
        <button type="button" className="pm-text-button" onClick={() => onSelectSection('members')}>
          {copy.members}
          <ProductIcon name="arrow" />
        </button>
      </ProductPanel>
      <ProductPanel
        title={locale === 'tr' ? 'Entegrasyon yapılandırması' : 'Integration configuration'}
        icon="integrations"
      >
        <button type="button" className="pm-text-button" onClick={() => onSelectSection('integrations')}>
          {copy.integrations}
          <ProductIcon name="arrow" />
        </button>
      </ProductPanel>
    </div>
  );
}
