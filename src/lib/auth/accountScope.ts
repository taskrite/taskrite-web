import { resetSessionScope, SESSION_SCOPE_RESET_EVENT } from './sessionScope';

let accountId: number | null = null;
let productId: number | null = null;
if (typeof window !== 'undefined')
  window.addEventListener(SESSION_SCOPE_RESET_EVENT, () => {
    accountId = null;
    productId = null;
  });
export function setApiAccountScope(next: number | null, nextProductId: number | null = null) {
  if (next === accountId && nextProductId === productId) return;
  resetSessionScope();
  accountId = next;
  productId = nextProductId;
}
export function getApiAccountScope() {
  return accountId;
}
