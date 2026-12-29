import { matchPath } from 'react-router-dom';
import { parseTaskKeyParts } from '@/features/task-management/utils/taskKey';
import { productIdForKey } from '@/lib/format/productKeys';

type ScopedDetailRoute = {
  pattern: string;
  /** Where to go when the record belongs to another workspace or product. */
  landing: string;
  /** The link may switch to the product it names. */
  selectsProduct?: boolean;
};

const SCOPED_DETAIL_ROUTES: ScopedDetailRoute[] = [
  { pattern: '/crm/products/:productId/tasks/:taskId', landing: '/crm/task-management', selectsProduct: true },
  { pattern: '/crm/task/:taskKey', landing: '/crm/task-management', selectsProduct: true },
  { pattern: '/crm/support-tickets/:ticketId', landing: '/crm/support-tickets' },
  { pattern: '/crm/products/:productId/departments/:departmentId', landing: '/crm/departments', selectsProduct: true },
  { pattern: '/calls/:callId', landing: '/crm/chat' },
];

/** Query parameters that point at a record of one product. */
const SCOPED_QUERY_KEYS = [
  'productId',
  'accountId',
  'taskId',
  'ticketId',
  'eventId',
  'todoId',
  'backlogTaskId',
  'groupId',
  'messageId',
  'repo',
  'workspace',
  'createProductId',
  'dashboardFocus',
  'shareTaskId',
];

export type LinkedScope = {
  /** The address names a record that belongs to one product. */
  isScoped: boolean;
  /** Product and account ids as written in the address; null when it does not name one. */
  productId: string | null;
  accountId: string | null;
  /** Opening the link may switch the workspace to its product. */
  selectsProduct: boolean;
  landing: string;
};

/** /crm/task/MOB-12 names its product through the key prefix; a bare number keeps the current product. */
function productIdFromTaskKey(taskKey: string, currentProductId: number | null): string | null {
  const prefix = parseTaskKeyParts(taskKey)?.prefix;
  const productId = prefix ? productIdForKey(prefix) : currentProductId;
  return productId == null ? null : String(productId);
}

/** Reads which product and account an address belongs to. */
export function readLinkedScope(pathname: string, search: string, currentProductId: number | null): LinkedScope {
  const query = new URLSearchParams(search);
  const detailRoute = SCOPED_DETAIL_ROUTES.find(route => matchPath(route.pattern, pathname));
  const params = detailRoute ? matchPath(detailRoute.pattern, pathname)?.params : undefined;
  const supportWorkspace = matchPath('/crm/support-tickets/:ticketId?', pathname) ? query.get('workspace') : null;

  return {
    isScoped: Boolean(detailRoute) || SCOPED_QUERY_KEYS.some(key => query.has(key)),
    productId:
      params?.productId ??
      (params?.taskKey ? productIdFromTaskKey(params.taskKey, currentProductId) : null) ??
      query.get('productId') ??
      supportWorkspace,
    accountId: query.get('accountId'),
    selectsProduct: Boolean(detailRoute?.selectsProduct) || supportWorkspace !== null,
    landing: detailRoute?.landing ?? pathname,
  };
}
