import React from 'react';
import { useLocation } from 'react-router-dom';
import { useProduct } from '@/context/ProductContext';
import { readLinkedScope } from './routeScope';

/**
 * Keeps an address and the selected workspace consistent. A history entry stays bound to the workspace it was opened
 * in, so going back to a record after switching products lands on the list instead of showing it in the wrong product.
 */
export function useRouteScope() {
  const { currentProductId, currentAccountId, products } = useProduct();
  const location = useLocation();
  const scopeKey = `${currentAccountId ?? 'no-account'}:${currentProductId ?? 'no-product'}`;
  const entryScopes = React.useRef(new Map<string, string>());
  const entryScope = entryScopes.current.get(location.key);
  const link = readLinkedScope(location.pathname, location.search, currentProductId);

  // Fresh deep links can enter an authorized product through the existing route checks.
  const targetProduct =
    link.selectsProduct && !entryScope ? products.find(product => product.id === Number(link.productId)) : undefined;
  const awaitingProduct = targetProduct && targetProduct.id !== currentProductId ? targetProduct : undefined;
  const isAwaitingProduct = awaitingProduct !== undefined;

  const openedElsewhere = entryScope !== undefined && entryScope !== scopeKey;
  const namesOtherProduct = link.productId != null && Number(link.productId) !== currentProductId && !isAwaitingProduct;
  const expectedAccountId = awaitingProduct ? awaitingProduct.accountId : currentAccountId;
  const namesOtherAccount = link.accountId != null && Number(link.accountId) !== expectedAccountId;
  const isWrongScope =
    Boolean(currentProductId) && link.isScoped && (openedElsewhere || namesOtherProduct || namesOtherAccount);

  React.useLayoutEffect(() => {
    if (currentProductId && link.isScoped && !entryScope && !isWrongScope && !isAwaitingProduct) {
      entryScopes.current.set(location.key, scopeKey);
    }
  }, [currentProductId, link.isScoped, entryScope, isWrongScope, isAwaitingProduct, location.key, scopeKey]);

  return { scopeKey, isWrongScope, landing: link.landing };
}
