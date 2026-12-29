import { translate } from '@/i18n';
import React from 'react';
import type { Product } from '../types';

const PAGE_SIZE = 50;

export function ProductCatalog({
  products,
  locale,
  renderProduct,
}: {
  products: Product[];
  locale: string;
  renderProduct: (product: Product) => React.ReactNode;
}) {
  const tr = locale === 'tr';
  const [search, setSearch] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [sort, setSort] = React.useState('default');
  const [page, setPage] = React.useState(1);
  const results = React.useMemo(() => {
    const normalize = (value: string) => value.toLocaleLowerCase(tr ? 'tr-TR' : 'en-US');
    const query = normalize(search.trim());
    const filtered = products.filter(
      product =>
        (!status || product.status === status) &&
        (!query ||
          [product.name, product.description, product.manager].some(value => normalize(value).includes(query))),
    );
    if (sort !== 'default') {
      const collator = new Intl.Collator(locale, { numeric: true, sensitivity: 'base' });
      filtered.sort((a, b) => collator.compare(a.name, b.name) * (sort === 'desc' ? -1 : 1));
    }
    return filtered;
  }, [products, search, status, sort, locale, tr]);
  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const start = (current - 1) * PAGE_SIZE;
  return (
    <>
      {products.length > 1 && (
        <div className="pm-catalog-controls">
          <label>
            {translate(locale, 'ui.productCatalog.searchProducts')}
            <input
              type="search"
              value={search}
              onChange={event => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <label>
            {translate(locale, 'ui.productCatalog.status')}
            <select
              value={status}
              onChange={event => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="">{translate(locale, 'ui.productCatalog.allStatuses')}</option>
              <option value="active">{translate(locale, 'ui.productCatalog.active')}</option>
              <option value="inactive">{translate(locale, 'ui.productCatalog.inactive')}</option>
            </select>
          </label>
          <label>
            {translate(locale, 'ui.productCatalog.sort')}
            <select
              value={sort}
              onChange={event => {
                setSort(event.target.value);
                setPage(1);
              }}
            >
              <option value="default">{translate(locale, 'ui.productCatalog.default')}</option>
              <option value="asc">{translate(locale, 'ui.productCatalog.nameAz')}</option>
              <option value="desc">{translate(locale, 'ui.productCatalog.nameZa')}</option>
            </select>
          </label>
        </div>
      )}
      {results.length ? (
        <div className="pm-product-grid">{results.slice(start, start + PAGE_SIZE).map(renderProduct)}</div>
      ) : (
        <p className="pm-empty" role="status">
          {translate(locale, 'ui.productCatalog.noProductsMatchFilters')}
        </p>
      )}
      {pages > 1 && (
        <nav className="pm-catalog-pagination" aria-label={translate(locale, 'ui.productCatalog.productPages')}>
          <button className="pm-button" type="button" disabled={current === 1} onClick={() => setPage(current - 1)}>
            {translate(locale, 'ui.productCatalog.previous')}
          </button>
          <span role="status">
            {start + 1}–{Math.min(start + PAGE_SIZE, results.length)} / {results.length}
          </span>
          <button className="pm-button" type="button" disabled={current === pages} onClick={() => setPage(current + 1)}>
            {translate(locale, 'ui.productCatalog.next')}
          </button>
        </nav>
      )}
    </>
  );
}
