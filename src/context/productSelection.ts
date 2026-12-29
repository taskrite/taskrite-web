import type { ProductWorkspace } from '@/features/accounts/utils/productAccount';

/** Earlier releases stored the product name for every user of the browser. */
const LEGACY_PRODUCT_KEY = 'selectedProduct';
/** Stored instead of an id while the person still has to pick a product. */
const CHOOSE_PRODUCT = 'choose';

export type SelectionStorageKeys = { product: string; account: string };

export function selectionStorageKeys(userId: number | undefined): SelectionStorageKeys {
  return { product: `taskrite.product.v2.${userId}`, account: `taskrite.account.v1.${userId}` };
}

// The remembered selection is a convenience: blocked storage must never break the workspace.
function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    /* non-critical; safe to ignore */
  }
}

export function readSavedId(key: string) {
  return Number(read(key));
}

export function saveId(key: string, id: number | null) {
  write(key, id ? String(id) : null);
}

export function saveProductChoicePending(key: string) {
  write(key, CHOOSE_PRODUCT);
}

/**
 * The product to open after the list was loaded, or null when the person has to choose. An explicit choice wins over
 * the product that is already open, then the product name kept by earlier releases, then the remembered account.
 */
export function pickProduct({
  products,
  openProductId,
  savedChoice,
  legacyName,
  savedAccountId,
}: {
  products: ProductWorkspace[];
  openProductId: number | null;
  savedChoice: string | null;
  legacyName: string | null;
  savedAccountId: number | null;
}): number | null {
  if (savedChoice === CHOOSE_PRODUCT) return null;
  const savedProductId = Number(savedChoice);
  if (savedProductId > 0) return products.find(product => product.id === savedProductId)?.id ?? null;
  if (products.some(product => product.id === openProductId)) return openProductId;

  const legacyMatches = legacyName ? products.filter(product => product.name === legacyName) : [];
  if (legacyMatches.length > 0) return legacyMatches.length === 1 ? legacyMatches[0].id : null;

  if (savedAccountId) return products.find(product => product.accountId === savedAccountId)?.id ?? null;
  return products[0]?.id ?? null;
}

/** Picks the product to open and brings the stored selection in line with it. */
export function restoreProductSelection({
  keys,
  products,
  openProductId,
  rememberAccount,
}: {
  keys: SelectionStorageKeys;
  products: ProductWorkspace[];
  openProductId: number | null;
  rememberAccount: boolean;
}): number | null {
  const savedChoice = read(keys.product);
  const legacyName = read(LEGACY_PRODUCT_KEY);
  const savedAccountId = rememberAccount ? readSavedId(keys.account) : 0;
  const productId = pickProduct({
    products,
    openProductId,
    savedChoice,
    legacyName,
    savedAccountId: savedAccountId > 0 ? savedAccountId : null,
  });

  saveId(keys.product, productId);
  if (productId && rememberAccount) {
    saveId(keys.account, products.find(product => product.id === productId)?.accountId ?? null);
  }
  const isAmbiguousLegacyName = products.filter(product => product.name === legacyName).length > 1;
  if (!productId && (savedChoice === CHOOSE_PRODUCT || Number(savedChoice) > 0 || isAmbiguousLegacyName)) {
    saveProductChoicePending(keys.product);
  }
  write(LEGACY_PRODUCT_KEY, null);
  return productId;
}
