import React from 'react';
import { useAuth } from './AuthContext';
import {
  readSavedId,
  restoreProductSelection,
  saveId,
  saveProductChoicePending,
  selectionStorageKeys,
} from './productSelection';
import {
  classifyLoadError,
  fetchProductCollection,
  fetchWorkspaceAccounts,
  toSelectableProducts,
  type WorkspaceAccount,
  type WorkspaceLoadError,
} from './workspaceApi';
import { isSaaSDeployment } from '@/config/deployment';
import type { ProductWorkspace, ProductWorkspaceApiItem } from '@/features/accounts/utils/productAccount';
import { errorStatus, isAbortError } from '@/lib/api/errorShape';
import { setApiAccountScope } from '@/lib/auth/accountScope';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';
import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '@/lib/auth/workspaceAuthorizationEvents';
import { recordRefreshDiagnostic } from '@/lib/diagnostics/refreshDiagnostics';
import { registerProductKeys } from '@/lib/format/productKeys';
import { beginPrivateImageValidation, invalidatePrivateImages } from '@/lib/images/privateImages';

export { workspaceAccountsUrl, type WorkspaceAccount } from './workspaceApi';
export type ProductId = number;
export type Product = ProductWorkspace;
export type ProductLoadError = WorkspaceLoadError;

interface ProductContextValue {
  productCollection?: { products: readonly ProductWorkspaceApiItem[]; total: number } | null;
  validationRevision?: number;
  accounts: WorkspaceAccount[];
  canCreateCompany: boolean;
  canCreateAccountProduct: boolean;
  canManageBilling: boolean;
  accountsLoading: boolean;
  accountsError: boolean;
  accountsLoadError?: ProductLoadError | null;
  refreshAccounts: () => Promise<void>;
  setCurrentAccount: (id: number, options?: { selectProduct?: boolean }) => void;
  products: Product[];
  currentProduct: string;
  currentProductRecord: Product | null;
  currentProductId: number | null;
  currentAccountId: number | null;
  currentAccountName: string;
  currentAccountSlug: string;
  hasProducts: boolean;
  isLoading: boolean;
  loadError: ProductLoadError | null;
  selectionRequired: boolean;
  setCurrentProduct: (product: ProductId, accountId?: number | null) => void;
  refreshProducts: () => Promise<void>;
}

const ProductContext = React.createContext<ProductContextValue | undefined>(undefined);
const EMPTY_PRODUCTS: Product[] = [];
const EMPTY_ACCOUNTS: WorkspaceAccount[] = [];

export const ProductProvider: React.FC<{ children: React.ReactNode; initialProducts?: Product[] }> = ({
  children,
  initialProducts,
}) => {
  const { user } = useAuth();
  const userId = user?.userId;
  const storageKeys = React.useMemo(() => selectionStorageKeys(userId), [userId]);
  const [snapshot, setSnapshot] = React.useState<{
    userId: typeof userId;
    products: Product[];
    collection: { products: ProductWorkspaceApiItem[]; total: number } | null;
  }>({ userId, products: initialProducts ?? [], collection: null });
  const [validationRevision, setValidationRevision] = React.useState(0);
  const validationFlight = React.useRef<{ scope: string; promise: Promise<unknown> } | null>(null);
  const products = snapshot.userId === userId ? snapshot.products : EMPTY_PRODUCTS;
  const [selected, setSelected] = React.useState<number | null>(initialProducts?.[0]?.id ?? null);
  const [loading, setIsLoading] = React.useState(Boolean(user));
  const [settledUser, setSettledUser] = React.useState<typeof userId | null>(null);
  const isLoading = !!userId && (loading || settledUser !== userId);
  const [loadError, setLoadError] = React.useState<ProductLoadError | null>(null);
  const generation = React.useRef(0);
  const [accountSnapshot, setAccountSnapshot] = React.useState<{
    userId: typeof userId;
    accounts: WorkspaceAccount[];
    canCreateCompany: boolean;
    verified?: boolean;
  }>({ userId, accounts: [], canCreateCompany: false });
  const [accountOverride, setAccountOverride] = React.useState<number | null>(null);
  const [accountsLoading, setAccountsLoading] = React.useState(isSaaSDeployment);
  const [accountsLoadError, setAccountsLoadError] = React.useState<ProductLoadError | null>(null);
  const accountsError = !!accountsLoadError;
  const accountGeneration = React.useRef(0);
  const accounts = accountSnapshot.userId === userId ? accountSnapshot.accounts : EMPTY_ACCOUNTS;
  const selectedProduct = products.find(product => product.id === selected) ?? null;
  const membershipVerified = accountSnapshot.userId === userId && accountSnapshot.verified;
  const isMember =
    !isSaaSDeployment || !membershipVerified || accounts.some(account => account.id === selectedProduct?.accountId);
  const currentProductRecord =
    isMember && (accountOverride === null || selectedProduct?.accountId === accountOverride) ? selectedProduct : null;
  const currentProductId = currentProductRecord?.id ?? null;
  // Product keys (MOB in MOB-12) are derived from the visible product list; idempotent per render.
  registerProductKeys(products, currentProductId);
  const currentAccountId =
    accountOverride != null && accounts.some(a => a.id === accountOverride)
      ? accountOverride
      : (currentProductRecord?.accountId ?? null);
  const permissionScope = `${userId}:${currentAccountId}:${currentProductId}`;
  const apiScopeApplied = settledUser === userId && (currentAccountId !== null || currentProductId !== null);
  const accountValidationScope = `${apiScopeApplied ? 'active' : 'initial'}:${permissionScope}`;
  const [verifiedPermissionScope, setVerifiedPermissionScope] = React.useState('');

  React.useLayoutEffect(() => {
    if (!userId || settledUser !== userId) setApiAccountScope(null);
    else if (settledUser === userId) setApiAccountScope(currentAccountId, currentProductId);
  }, [currentAccountId, currentProductId, userId, settledUser]);

  const setCurrentProduct = React.useCallback(
    (id: ProductId, expectedAccountId?: number | null) => {
      const product = products.find(p => p.id === id);
      if (!product || (expectedAccountId !== undefined && product.accountId !== expectedAccountId)) return;
      if (
        isSaaSDeployment &&
        expectedAccountId !== undefined &&
        (expectedAccountId !== currentAccountId || !accounts.some(a => a.id === expectedAccountId))
      )
        return;
      if (currentProductId === id) return;
      invalidatePrivateImages();
      setSelected(id);
      setAccountOverride(null);
      saveId(storageKeys.account, product.accountId);
      saveId(storageKeys.product, id);
    },
    [products, storageKeys, currentAccountId, currentProductId, accounts],
  );

  const refreshAccounts = React.useCallback(async () => {
    if (!isSaaSDeployment || !userId) return;
    const request = ++accountGeneration.current;
    setAccountsLoading(true);
    try {
      const { accounts: nextAccounts, canCreateCompany } = await fetchWorkspaceAccounts();
      if (request === accountGeneration.current) {
        setAccountSnapshot({ userId, accounts: nextAccounts, canCreateCompany, verified: true });
        setAccountsLoadError(null);
        setVerifiedPermissionScope(accountValidationScope);
        const savedAccountId = readSavedId(storageKeys.account);
        // A person with exactly one workspace never has to pick it from an empty "choose a workspace" screen.
        const onlyAccountId = nextAccounts.length === 1 ? nextAccounts[0].id : null;
        setAccountOverride(previous => {
          const preferredId = previous ?? savedAccountId;
          return nextAccounts.some(account => account.id === preferredId) ? preferredId : onlyAccountId;
        });
      }
    } catch (error) {
      if (request === accountGeneration.current && !isAbortError(error)) setAccountsLoadError(classifyLoadError(error));
    } finally {
      if (request === accountGeneration.current) setAccountsLoading(false);
    }
  }, [userId, storageKeys, accountValidationScope]);

  const setCurrentAccount = React.useCallback(
    (id: number, options?: { selectProduct?: boolean }) => {
      if (!accounts.some(a => a.id === id)) return;
      invalidatePrivateImages();
      setAccountOverride(id);
      saveId(storageKeys.account, id);
      const letPersonChoose = options?.selectProduct === false;
      const product = letPersonChoose ? undefined : products.find(p => p.accountId === id);
      setSelected(product?.id ?? null);
      saveId(storageKeys.product, product?.id ?? null);
      if (letPersonChoose) saveProductChoicePending(storageKeys.product);
    },
    [accounts, products, storageKeys],
  );

  const refreshProducts = React.useCallback(async () => {
    const request = ++generation.current;
    const scopeVersion = getSessionScopeVersion();
    const ownsRequest = () => request === generation.current && scopeVersion === getSessionScopeVersion();
    const endImageValidation = beginPrivateImageValidation();
    if (!userId) {
      endImageValidation();
      return;
    }
    recordRefreshDiagnostic('workspace-validation-start');
    setValidationRevision(value => value + 1);
    setIsLoading(true);
    setLoadError(null);
    try {
      const collection = await fetchProductCollection(ownsRequest);
      if (!collection || !ownsRequest()) return;
      const nextProducts = toSelectableProducts(collection);
      setSnapshot({ userId, products: nextProducts, collection: { products: collection, total: collection.length } });
      setSelected(previous =>
        restoreProductSelection({
          keys: storageKeys,
          products: nextProducts,
          openProductId: previous,
          rememberAccount: isSaaSDeployment,
        }),
      );
    } catch (error) {
      if (!ownsRequest()) return;
      if (isAbortError(error)) return;
      const status = errorStatus(error);
      setLoadError(classifyLoadError(error));
      if (status === 401 || status === 403) {
        setSnapshot({ userId, products: [], collection: null });
        setSelected(null);
      }
    } finally {
      endImageValidation();
      recordRefreshDiagnostic('workspace-validation-end');
      if (request === generation.current) {
        setSettledUser(userId);
        setIsLoading(false);
      }
    }
  }, [userId, storageKeys]);

  React.useEffect(() => {
    void refreshAccounts();
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- request counter / live collection, not a DOM ref: cleanup must act on the current value
      accountGeneration.current++;
    };
  }, [refreshAccounts]);

  React.useEffect(() => {
    setAccountOverride(null);
  }, [userId]);

  React.useEffect(() => {
    setSelected(null);
    if (userId) void refreshProducts();
    else {
      setSnapshot({ userId, products: [], collection: null });
      setIsLoading(false);
      setLoadError(null);
    }
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- request counter / live collection, not a DOM ref: cleanup must act on the current value
      generation.current++;
    };
  }, [userId, refreshProducts]);

  React.useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== storageKeys.product) return;
      const id = Number(event.newValue);
      if (products.some(p => p.id === id)) {
        setAccountOverride(null);
        setSelected(id);
      } else {
        void refreshProducts();
      }
    };
    const handleAuthorizationChanged = (event: Event) => {
      const productId = (event as CustomEvent<{ productId?: number }>).detail?.productId;
      if (productId !== undefined && productId !== currentProductId) return;
      const scope = `${permissionScope}:${getSessionScopeVersion()}`;
      if (validationFlight.current?.scope === scope) return;
      // Only share currently pending validation. Never cache an authorization decision.
      const promise = Promise.all([refreshProducts(), refreshAccounts()]);
      validationFlight.current = { scope, promise };
      void promise.finally(() => {
        if (validationFlight.current?.promise === promise) validationFlight.current = null;
      });
    };
    // Tab switches are not workspace changes. Keep mounted forms and dialogs intact.
    // SignalR reconnection and actual access changes still trigger fresh validation.
    window.addEventListener('storage', handleStorage);
    window.addEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, handleAuthorizationChanged);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, handleAuthorizationChanged);
    };
  }, [storageKeys, products, refreshProducts, refreshAccounts, permissionScope, currentProductId]);

  const account = accounts.find(a => a.id === currentAccountId);
  const productCollection = snapshot.userId === userId ? snapshot.collection : null;
  const canCreateCompany =
    !accountsLoading && !accountsError && accountSnapshot.userId === userId && accountSnapshot.canCreateCompany;
  // Account roles only count for the workspace they were loaded for.
  const accountRoleVerified = verifiedPermissionScope === accountValidationScope;
  const accountRoleUsable = accountRoleVerified && !accountsLoading && !accountsError;
  const canCreateAccountProduct = accountRoleUsable && (account?.role === 'owner' || account?.role === 'admin');
  const isBillingOwner = isSaaSDeployment
    ? accountRoleUsable && account?.isOwner === true
    : currentProductRecord?.isAccountOwner === true;
  const canManageBilling = !isLoading && !loadError && isBillingOwner;

  // 60+ components read this context; a stable value keeps unrelated provider renders from re-rendering all of them.
  const value = React.useMemo<ProductContextValue>(
    () => ({
      productCollection,
      validationRevision,
      accounts,
      accountsLoading: accountsLoading || (isSaaSDeployment && !accountsError && !accountRoleVerified),
      accountsError,
      accountsLoadError,
      refreshAccounts,
      setCurrentAccount,
      canCreateCompany,
      canCreateAccountProduct,
      canManageBilling,
      products,
      currentProduct: currentProductRecord?.name ?? '',
      currentProductRecord,
      currentProductId,
      currentAccountId,
      currentAccountName: account?.name ?? currentProductRecord?.accountName ?? '',
      currentAccountSlug: currentProductRecord?.accountSlug ?? '',
      hasProducts: products.length > 0,
      isLoading,
      loadError,
      selectionRequired: products.length > 0 && !currentProductId,
      setCurrentProduct,
      refreshProducts,
    }),
    [
      productCollection,
      validationRevision,
      accounts,
      accountsLoading,
      accountsError,
      accountRoleVerified,
      accountsLoadError,
      refreshAccounts,
      setCurrentAccount,
      canCreateCompany,
      canCreateAccountProduct,
      canManageBilling,
      account,
      isLoading,
      loadError,
      currentProductRecord,
      products,
      currentProductId,
      currentAccountId,
      setCurrentProduct,
      refreshProducts,
    ],
  );

  return <ProductContext.Provider value={value}>{children}</ProductContext.Provider>;
};

export const useProduct = () => {
  const context = React.useContext(ProductContext);
  if (!context) throw new Error('useProduct must be used within a ProductProvider');
  return context;
};
