import clsx from 'clsx';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { CheckoutOrder } from '../types';
import { panelClass, type ThemeMode } from '../utils/checkoutStyles';
import type { CheckoutText } from '../utils/checkoutText';
import { ShieldIcon } from './CheckoutIcons';

export function OrderCreated({
  theme,
  text,
  order,
  onBackToBilling,
}: {
  theme: ThemeMode;
  text: CheckoutText;
  order: CheckoutOrder;
  onBackToBilling: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={clsx('mx-auto max-w-2xl rounded-xl border p-8 text-center', panelClass(theme), workspace.border)}>
      <ShieldIcon className={clsx('mx-auto h-10 w-10', theme === 'dark' ? 'text-emerald-300' : 'text-emerald-700')} />
      <h2 className={clsx('mt-4 text-xl font-semibold', workspace.textPrimary)}>{text.orderPrepared}</h2>
      <p className={clsx('mt-2 text-sm leading-6', workspace.textSecondary)}>{text.orderPreparedDescription}</p>
      <div
        className={clsx(
          'mx-auto mt-5 w-fit rounded-lg border px-4 py-2 text-sm font-semibold',
          workspace.border,
          workspace.textPrimary,
        )}
      >
        {order.orderNumber || order.id || text.pendingOrder}
      </div>
      <WorkspaceButton theme={theme} variant="primary" className="mt-6" onClick={onBackToBilling}>
        {text.backToBilling}
      </WorkspaceButton>
    </div>
  );
}
