import React from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';

import { useProduct } from '@/context/ProductContext';
import { useTheme } from '@/context/ThemeContext';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import TaskManagement from './TaskManagement';
import { parseTaskKeyParts, taskHref } from '../utils/taskKey';
import { productIdForKey } from '@/lib/format/productKeys';

function parsePositiveInt(value?: string) {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export default function TaskWorkspacePage() {
  const { productId: productIdParam, taskId: taskIdParam, taskKey: taskKeyParam } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { products, currentProductId, setCurrentProduct, isLoading } = useProduct();
  const { theme } = useTheme();
  const { t } = useI18n();
  const workspace = getWorkspaceStyles(theme);
  // /crm/task/MOB-12: the key prefix names the product (a bare number keeps the current one).
  const keyed = taskKeyParam ? parseTaskKeyParts(taskKeyParam) : null;
  const productId = taskKeyParam
    ? keyed?.prefix
      ? productIdForKey(keyed.prefix)
      : currentProductId
    : parsePositiveInt(productIdParam);
  const taskId = taskKeyParam ? (keyed?.id ?? null) : parsePositiveInt(taskIdParam);
  const requestedReturnPath = new URLSearchParams(location.search).get('returnTo');
  const returnPath =
    requestedReturnPath === '/crm/task-backlog' || requestedReturnPath?.startsWith('/crm/task-backlog?')
      ? requestedReturnPath
      : '/crm/task-management';

  React.useEffect(() => {
    if (!productId || isLoading) return;
    if (currentProductId === productId) return;
    const product = products.find(item => item.id === productId);
    if (product) {
      setCurrentProduct(product.id);
    }
  }, [currentProductId, isLoading, productId, products, setCurrentProduct]);

  // Product keys are known once the product list has loaded.
  if (taskKeyParam && isLoading) {
    return (
      <div className={`flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4 ${workspace.pageBg}`}>
        <p role="status" className={`text-sm ${workspace.textSecondary}`}>
          {t('ui.taskWorkspacePage.opening')}
        </p>
      </div>
    );
  }

  if (!taskId || (!productId && !taskKeyParam)) {
    return <Navigate to="/crm/task-management" replace />;
  }

  // Legacy /crm/products/:productId/tasks/:taskId links move to the key address once the product is known.
  if (!taskKeyParam && productId && !isLoading && products.some(item => item.id === productId)) {
    return <Navigate to={`${taskHref(taskId, productId)}${location.search}`} replace />;
  }

  if (!productId || isLoading || currentProductId !== productId) {
    const inaccessible =
      !productId || (!isLoading && products.length > 0 && !products.some(item => item.id === productId));
    // A key prefix that no product uses cannot point at any task: say "not found", not "no access".
    const unknownKey = Boolean(taskKeyParam && keyed?.prefix && !productId);
    return (
      <div className={`flex min-h-[calc(100vh-3.5rem)] items-center justify-center px-4 ${workspace.pageBg}`}>
        <div className={`w-full max-w-md rounded-md border px-5 py-4 text-sm ${workspace.modal}`}>
          <p className={`font-semibold ${workspace.textPrimary}`}>
            {unknownKey
              ? t('ui.taskWorkspacePage.notFoundTitle')
              : inaccessible
                ? t('ui.taskWorkspacePage.unavailableTitle')
                : t('ui.taskWorkspacePage.opening')}
          </p>
          <p className={`mt-1 text-xs leading-5 ${workspace.textSecondary}`}>
            {unknownKey
              ? t('ui.taskWorkspacePage.notFoundBody', { key: taskKeyParam?.toUpperCase() ?? '' })
              : inaccessible
                ? t('ui.taskWorkspacePage.unavailableBody')
                : t('ui.taskWorkspacePage.selectingProduct')}
          </p>
          {inaccessible ? (
            <button
              type="button"
              onClick={() => navigate('/crm/task-management', { replace: true })}
              className={`mt-4 rounded-md px-3 py-2 text-xs font-semibold ${workspace.buttonSecondary}`}
            >
              {t('ui.taskWorkspacePage.backToBoard')}
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <TaskManagement
      embeddedMode
      embeddedTaskId={taskId}
      detailVariant="page"
      onEmbeddedClose={() => navigate(returnPath)}
    />
  );
}
