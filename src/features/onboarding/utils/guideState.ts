/** Browser storage key of the guide; creating a product stores "open" under it. */
export const onboardingKey = (user: number, product: number) => `taskrite.onboarding.${user}.${product}`;

/** "open" or "dismissed" where the guide was offered; null for products that never had one. */
export function readGuideState(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function storeGuideState(key: string, open: boolean) {
  try {
    localStorage.setItem(key, open ? 'open' : 'dismissed');
  } catch {
    /* Keep the current view usable if storage is unavailable. */
  }
}
