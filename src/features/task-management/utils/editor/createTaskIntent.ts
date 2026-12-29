import { FALLBACK_PRODUCT_ROLES, findAuthorizedProductRole } from '@/config/productRoles';

// UI affordance only; task APIs remain the authorization authority.
const taskRoles = new Set([
  'cto',
  'product-owner',
  'project-manager',
  'business-analyst',
  'software-developer',
  'frontend-developer',
  'backend-developer',
  'fullstack-developer',
  'qa-engineer',
  'ui-ux-designer',
  'devops-engineer',
  'scrum-master',
  'mobile-developer',
  'data-scientist',
  'admin',
  'owner',
  'developer',
  'member',
  'user',
]);
export function canOfferTaskCreation(authorizationStatus: string, role: string | undefined, productId: number | null) {
  const normalized = findAuthorizedProductRole(role || '', FALLBACK_PRODUCT_ROLES)?.key;
  return authorizationStatus === 'authorized' && !!productId && !!normalized && taskRoles.has(normalized);
}
export function createTaskHref(productId: number) {
  return `/crm/task-management?newTask=1&createProductId=${productId}`;
}
