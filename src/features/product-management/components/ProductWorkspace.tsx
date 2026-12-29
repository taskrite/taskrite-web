import { translate } from '@/i18n';
import { ProductManagerIdentity } from './ProductManagerIdentity';
import React from 'react';
import { ProductIcon, type ProductIconName } from './ProductIcon';
import { EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import { AvatarBadge, formatDate, InfoTile } from './ProductManagementUi';
import type { ProductManagementCopy } from '../utils/productManagementCopy';
import type { Product } from '../types';
import type { ProductOpsSignal } from '../utils/productManagementViewModel';
import { productKeyFor } from '@/lib/format/productKeys';
export { ProductIcon } from './ProductIcon';

export type ProductSection = 'overview' | 'members' | 'invitations' | 'integrations' | 'settings' | 'audit';
export function ProductPanel({
  title,
  icon,
  children,
  className = '',
}: React.PropsWithChildren<{ title: string; icon?: ProductIconName; className?: string }>) {
  return (
    <section className={`pm-panel ${className}`}>
      <h3 className="pm-panel-title">
        {icon && <ProductIcon name={icon} />} {title}
      </h3>
      {children}
    </section>
  );
}

export function ProductDetailHeader({
  product,
  theme,
  locale,
  copy,
  onEdit,
}: {
  product: Product;
  theme: 'light' | 'dark';
  locale: string;
  copy: ProductManagementCopy;
  onEdit?: () => void;
}) {
  return (
    <header className="pm-detail-header">
      <div className="pm-product-identity">
        <div className="pm-product-logo">
          <AvatarBadge theme={theme} value={product.name} imageUrl={product.productImageUrl} tone="blue" square />
        </div>
        <div className="pm-identity-copy">
          <div className="pm-title-line">
            <h1>{product.name}</h1>
            <EnterpriseStatusBadge theme={theme} tone={product.status === 'active' ? 'success' : 'neutral'} dot>
              {product.status === 'active' ? copy.active : copy.inactive}
            </EnterpriseStatusBadge>
          </div>
          <p className="pm-header-description">
            {product.description ||
              (locale === 'tr'
                ? 'Bu ürün için henüz açıklama eklenmedi.'
                : 'No description has been added for this product.')}
          </p>
          <div className="pm-header-meta">
            {product.accountName && product.accountName.trim() !== product.name.trim() && (
              <span>{product.accountName}</span>
            )}
            <span>
              {copy.manager}: <ProductManagerIdentity product={product} theme={theme} />
            </span>
          </div>
        </div>
      </div>
      {onEdit && (
        <button type="button" className="pm-button pm-button-secondary" onClick={onEdit}>
          <ProductIcon name="edit" />
          {copy.edit}
        </button>
      )}
    </header>
  );
}

export function ProductTabs({
  active,
  onSelect,
  items,
  label,
}: {
  active: ProductSection;
  onSelect: (section: ProductSection) => void;
  items: Array<{ id: ProductSection; label: string; count?: number | string }>;
  label: string;
}) {
  function move(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!offset && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : (index + offset + items.length) % items.length;
    onSelect(items[next].id);
    event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
  }
  return (
    <div className="pm-tabs" role="tablist" aria-label={label}>
      {items.map((item, index) => (
        <button
          key={item.id}
          id={`product-tab-${item.id}`}
          role="tab"
          aria-selected={active === item.id}
          aria-controls="product-tab-panel"
          tabIndex={active === item.id ? 0 : -1}
          type="button"
          onClick={() => onSelect(item.id)}
          onKeyDown={event => move(event, index)}
        >
          <ProductIcon name={item.id} />
          <span>{item.label}</span>
          {item.count !== undefined && <span className="pm-tab-count">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function ProductOverview({
  product,
  theme,
  locale,
  copy,
  signal,
  memberCount,
  canManage,
  onEdit,
  onSelect,
}: {
  product: Product;
  theme: 'light' | 'dark';
  locale: string;
  copy: ProductManagementCopy;
  signal: ProductOpsSignal;
  memberCount: number;
  canManage: boolean;
  onEdit: () => void;
  onSelect: (section: ProductSection) => void;
}) {
  const checks = [
    { label: translate(locale, 'ui.productWorkspace.teamMembers'), ok: memberCount > 0, optional: false, known: true },
    {
      label: translate(locale, 'ui.productWorkspace.responsibleManager'),
      ok: product.managerUserId > 0,
      optional: false,
      known: true,
    },
    {
      label: translate(locale, 'ui.productWorkspace.productDescription'),
      ok: Boolean(product.description.trim()),
      optional: true,
      known: true,
    },
    {
      label: translate(locale, 'ui.productWorkspace.gitlabConnection'),
      ok: signal.gitlabConnections > 0,
      optional: true,
      known: signal.gitlabLoaded,
    },
  ];
  return (
    <div className="pm-overview">
      <div className="pm-overview-main">
        <ProductPanel title={translate(locale, 'ui.productWorkspace.productInformation')} icon="overview">
          <div className="pm-description">
            <span className="pm-field-label">{copy.description}</span>
            <p>{product.description || translate(locale, 'ui.productWorkspace.addShortDescriptionShare')}</p>
            {!product.description && canManage && (
              <button type="button" className="pm-text-button" onClick={onEdit}>
                {translate(locale, 'ui.productWorkspace.addDescription')} <ProductIcon name="arrow" />
              </button>
            )}
          </div>
          <div className="pm-info-grid">
            {/* The prefix this product's tasks use (AM-12); the old TR-PROD-001 code was not used anywhere else. */}
            <InfoTile
              theme={theme}
              label={translate(locale, 'ui.productWorkspace.taskKeyPrefix')}
              value={translate(locale, 'ui.productWorkspace.taskKeyValue', { key: productKeyFor(product.id) })}
            />
            {product.createdAt && (
              <InfoTile theme={theme} label={copy.createdAt} value={formatDate(product.createdAt, locale)} />
            )}
            <InfoTile
              theme={theme}
              label={copy.status}
              value={product.status === 'active' ? copy.active : copy.inactive}
            />
          </div>
        </ProductPanel>
        <ProductPanel title={translate(locale, 'ui.productWorkspace.gitlabConnection')} icon="integrations">
          <div className="pm-connection-summary">
            <div>
              <EnterpriseStatusBadge theme={theme} tone="neutral">
                {signal.gitlabLoaded
                  ? signal.gitlabConnections > 0
                    ? translate(locale, 'ui.productWorkspace.configured')
                    : translate(locale, 'ui.productWorkspace.notConfigured')
                  : translate(locale, 'ui.productWorkspace.informationUnavailable')}
              </EnterpriseStatusBadge>
              <p>
                {signal.gitlabProjectNames.length
                  ? signal.gitlabProjectNames.join(' · ')
                  : translate(locale, 'ui.productWorkspace.gitlabConfigurationOptional')}
              </p>
            </div>
            {canManage && (
              <button type="button" className="pm-button pm-button-secondary" onClick={() => onSelect('integrations')}>
                {translate(locale, 'ui.productWorkspace.gitlabSettings')}
                <ProductIcon name="arrow" />
              </button>
            )}
          </div>
        </ProductPanel>
      </div>
      <aside className="pm-overview-side">
        <ProductPanel title={translate(locale, 'ui.productWorkspace.productHealth')} icon="check">
          <p className="pm-panel-note">{translate(locale, 'ui.productWorkspace.workspaceConfigurationGlance')}</p>
          <ul className="pm-health-list">
            {checks.map(item => (
              <li key={item.label}>
                <span className={`pm-health-mark ${item.ok && item.known ? 'is-complete' : ''}`}>
                  {item.ok && item.known ? <ProductIcon name="check" /> : <span aria-hidden="true">·</span>}
                </span>
                <span>
                  {item.label}
                  <small>
                    {!item.known
                      ? translate(locale, 'ui.productWorkspace.notVerified')
                      : item.ok
                        ? translate(locale, 'ui.productWorkspace.configured')
                        : item.optional
                          ? translate(locale, 'ui.productWorkspace.optional')
                          : translate(locale, 'ui.productWorkspace.notConfiguredYet')}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        </ProductPanel>
      </aside>
    </div>
  );
}
