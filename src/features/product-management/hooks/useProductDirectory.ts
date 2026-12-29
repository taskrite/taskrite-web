import React from 'react';
import { isSaaSDeployment } from '@/config/deployment';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { useProduct } from '@/context/ProductContext';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { loadProductCardSignals } from '../api/cardSummaries';
import {
  detailFailure,
  loadDirectoryProduct,
  loadDirectoryProducts,
  normalizeDirectoryProduct,
  type DetailStatus,
} from '../api/directoryDetail';
import { parseProductsResponse } from '../api/productManagementAdapters';
import type { Product } from '../types';
import { getProductSignal, type ProductOpsSignal } from '../utils/productManagementViewModel';

const COLLECTION_PAGE_SIZE = 100;

type FetchOptions = {
  /** Use the collection ProductContext has already verified instead of requesting it again. */
  useVerifiedCollection?: boolean;
  /** Refresh after a save: keep the page on screen (no loading state, no lost scroll position). */
  background?: boolean;
};

const productsOfCollection = (collection: unknown): Product[] =>
  parseProductsResponse(collection, 1, COLLECTION_PAGE_SIZE).products.map(normalizeDirectoryProduct);

const hasSameFields = (previous: Product, next: Product) =>
  (Object.keys(next) as Array<keyof Product>).every(key => previous[key] === next[key]);

/**
 * The product list and the product opened by the URL, with the card signals (invitations, integrations).
 * `directoryScope` identifies the user and workspace the data belongs to; responses of an earlier scope are dropped.
 */
export function useProductDirectory({
  isDetail,
  requestedProductId,
  directoryScope,
}: {
  isDetail: boolean;
  requestedProductId: number | null;
  directoryScope: string;
}) {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const { currentAccountId, accountsLoading, isLoading: workspacesLoading, productCollection } = useProduct();

  const [products, setProducts] = React.useState<Product[]>([]);
  const [selectedProduct, setSelectedProduct] = React.useState<Product | null>(null);
  const [productSignals, setProductSignals] = React.useState<Record<number, ProductOpsSignal>>({});
  const [detailStatus, setDetailStatus] = React.useState<DetailStatus>('loading');
  const [listFailure, setListFailure] = React.useState<DetailStatus | null>(null);
  const [loadingProducts, setLoadingProducts] = React.useState(true);
  const [loadingSignals, setLoadingSignals] = React.useState(false);
  const [retryCount, setRetryCount] = React.useState(0);

  const mountedRef = React.useRef(true);
  const productRequest = React.useRef(0);
  const signalsRequest = React.useRef(0);
  const directoryScopeRef = React.useRef(directoryScope);
  directoryScopeRef.current = directoryScope;
  const selectedProductRef = React.useRef(selectedProduct);
  selectedProductRef.current = selectedProduct;

  // Layout effect (declared before the loaders): it must mark the page mounted before the layout effects that
  // start loading run, otherwise a StrictMode remount starts the load as 'cancelled' and an empty list wins.
  React.useLayoutEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const showProduct = React.useCallback((record: Product | null): Product[] => {
    // Keep the object when nothing changed: its identity decides whether the member data loads again.
    setSelectedProduct(previous => (previous && record && hasSameFields(previous, record) ? previous : record));
    setDetailStatus(record ? 'ready' : 'not-found');
    return record ? [record] : [];
  }, []);

  const fetchProducts = React.useCallback(
    async (options?: FetchOptions): Promise<Product[]> => {
      const request = ++productRequest.current;
      const scope = directoryScope;
      const cancelled = () =>
        !mountedRef.current || request !== productRequest.current || directoryScopeRef.current !== scope;
      try {
        if (!options?.background) setLoadingProducts(true);
        setListFailure(null);
        if (isSaaSDeployment && !currentAccountId) {
          setProducts([]);
          setSelectedProduct(null);
          setDetailStatus('not-found');
          return [];
        }
        const accountId = isSaaSDeployment ? currentAccountId! : undefined;
        // Read without awaiting, so a page backed by the verified collection never renders a loading state.
        const verified = !isSaaSDeployment && options?.useVerifiedCollection ? productCollection : null;
        if (isDetail) {
          if (selectedProductRef.current?.id !== requestedProductId) setDetailStatus('loading');
          if (!requestedProductId) {
            setDetailStatus('not-found');
            return [];
          }
          const record = verified
            ? (productsOfCollection(verified).find(product => product.id === requestedProductId) ?? null)
            : await loadDirectoryProduct(requestedProductId, cancelled, accountId);
          return cancelled() ? [] : showProduct(record);
        }
        const list = verified ? productsOfCollection(verified) : await loadDirectoryProducts(cancelled, accountId);
        if (cancelled()) return [];
        setProducts(list);
        return list;
      } catch (error) {
        if (cancelled()) return [];
        if (isDetail) {
          setSelectedProduct(null);
          setDetailStatus(detailFailure(error));
        } else {
          setProducts([]);
          setListFailure(detailFailure(error));
          addNotification(getApiErrorMessage(error, { locale, operation: 'product.manage' }), 'error');
        }
        return [];
      } finally {
        if (!cancelled()) setLoadingProducts(false);
      }
    },
    [
      locale,
      addNotification,
      isDetail,
      requestedProductId,
      productCollection,
      currentAccountId,
      directoryScope,
      showProduct,
    ],
  );

  const hydrateProductSignals = React.useCallback(
    async (productList: Product[]) => {
      const request = ++signalsRequest.current;
      const scope = directoryScope;
      const cancelled = () =>
        !mountedRef.current || request !== signalsRequest.current || directoryScopeRef.current !== scope;
      setProductSignals({});
      if (!productList.length || !currentAccountId) {
        setLoadingSignals(false);
        return;
      }
      setLoadingSignals(true);
      try {
        const signals = await loadProductCardSignals(
          currentAccountId,
          productList.map(product => product.id),
          cancelled,
        );
        if (!cancelled()) setProductSignals(signals);
      } catch {
        // Unknown is distinct from a verified zero. Never fall back to another workspace's metadata.
        if (!cancelled()) setProductSignals({});
      } finally {
        if (!cancelled()) setLoadingSignals(false);
      }
    },
    [currentAccountId, directoryScope],
  );

  React.useLayoutEffect(() => {
    productRequest.current++;
    signalsRequest.current++;
    setProducts([]);
    setSelectedProduct(null);
    setProductSignals({});
    setLoadingSignals(false);
    setLoadingProducts(true);
    setDetailStatus('loading');
  }, [directoryScope]);

  React.useLayoutEffect(() => {
    if (workspacesLoading || (isSaaSDeployment && accountsLoading)) return;
    const scope = directoryScope;
    void (async () => {
      const list = await fetchProducts({ useVerifiedCollection: true });
      if (directoryScopeRef.current !== scope) return;
      if (!isDetail) await hydrateProductSignals(list);
    })();
  }, [fetchProducts, hydrateProductSignals, retryCount, workspacesLoading, accountsLoading, isDetail, directoryScope]);

  const refreshInBackground = React.useCallback(async () => {
    const list = await fetchProducts({ background: true });
    await hydrateProductSignals(list);
  }, [fetchProducts, hydrateProductSignals]);

  const retry = React.useCallback(() => setRetryCount(value => value + 1), []);

  const getSignal = React.useCallback(
    (productId: number): ProductOpsSignal => getProductSignal(productSignals, productId),
    [productSignals],
  );

  /** Overwrites the card counters of one product with values read from its own endpoints. */
  const updateSignal = React.useCallback((productId: number, changes: Partial<ProductOpsSignal>) => {
    setProductSignals(previous => ({
      ...previous,
      [productId]: { ...getProductSignal(previous, productId), ...changes },
    }));
  }, []);

  return {
    products,
    selectedProduct,
    detailStatus,
    setDetailStatus,
    listFailure,
    loadingProducts,
    loadingSignals,
    retryCount,
    retry,
    refreshInBackground,
    getSignal,
    updateSignal,
  };
}
