import clsx from 'clsx';
import { EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { featureLabel } from '@/features/billing/utils/billingViewModel';
import type { BillingPlanFeature, CheckoutCart, CheckoutCartItem, CheckoutQuote, EntityId } from '../types';
import {
  formatCheckoutCurrency,
  highlightedFeatures,
  includedUsers,
  planFeatures,
  quoteLineForItem,
} from '../utils/cartQuote';
import { insetClass, type ThemeMode } from '../utils/checkoutStyles';
import type { CheckoutText } from '../utils/checkoutText';
import { CheckIcon, CreditCardIcon, TrashIcon } from './CheckoutIcons';
import { EmptyPanel, SectionTitle } from './CheckoutPrimitives';

export function CartStep({
  theme,
  locale,
  text,
  cart,
  quote,
  onRemoveItem,
  onReturnToBilling,
}: {
  theme: ThemeMode;
  locale: string;
  text: CheckoutText;
  cart: CheckoutCart | null;
  quote: CheckoutQuote | null;
  onRemoveItem: (itemId: EntityId) => Promise<void>;
  onReturnToBilling: () => void;
}) {
  const items = cart?.items ?? [];
  if (items.length === 0) {
    return (
      <EmptyPanel
        theme={theme}
        icon={<CreditCardIcon className="h-5 w-5" />}
        title={text.emptyCart}
        description={text.emptyCartDescription}
        action={
          <WorkspaceButton theme={theme} variant="primary" onClick={onReturnToBilling}>
            {text.choosePlan}
          </WorkspaceButton>
        }
      />
    );
  }
  return (
    <div className="p-5 sm:p-6">
      <SectionTitle theme={theme} title={text.cartReview} description={text.cartReviewDescription} />
      <div className="mt-5 space-y-3">
        {items.map((item, index) => (
          <CartItemCard
            key={item.id ?? index}
            theme={theme}
            locale={locale}
            text={text}
            item={item}
            index={index}
            quote={quote}
            onRemove={onRemoveItem}
          />
        ))}
      </div>
    </div>
  );
}

function CartItemCard({
  theme,
  locale,
  text,
  item,
  index,
  quote,
  onRemove,
}: {
  theme: ThemeMode;
  locale: string;
  text: CheckoutText;
  item: CheckoutCartItem;
  index: number;
  quote: CheckoutQuote | null;
  onRemove: (itemId: EntityId) => Promise<void>;
}) {
  const workspace = getWorkspaceStyles(theme);
  const price = quoteLineForItem(quote, item, index)?.subtotal ?? item.unitPrice ?? item.subtotal;
  const userLimit = includedUsers(item, quote, index);
  return (
    <article className={clsx('rounded-lg border p-4', workspace.border, insetClass(theme))}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={clsx('text-base font-semibold', workspace.textPrimary)}>
              {item.planName || item.planCode || text.subscriptionPlan}
            </h3>
            <EnterpriseStatusBadge theme={theme} tone="info">
              {text.monthlySubscription}
            </EnterpriseStatusBadge>
          </div>
          <p className={clsx('mt-1 text-sm leading-6', workspace.textSecondary)}>
            {item.description || text.subscriptionDescription}
          </p>
        </div>
        <div className="text-left lg:text-right">
          <div className={clsx('text-lg font-semibold', workspace.textPrimary)}>
            {formatCheckoutCurrency(price, item.currency || quote?.currency, locale)}
          </div>
          <div className={clsx('text-xs', workspace.textMuted)}>{text.excludingVat}</div>
        </div>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
        <div className="space-y-3">
          {userLimit != null ? (
            <div
              className={clsx(
                'rounded-md border px-3 py-2 text-sm',
                workspace.border,
                theme === 'dark' ? 'bg-slate-900/70' : 'bg-white',
              )}
            >
              <span className={workspace.textPrimary}>{text.upToUsers(userLimit)}</span>
              <span className={clsx('ml-2', workspace.textMuted)}>{text.noPerUserCharges}</span>
            </div>
          ) : null}
          <FeatureList theme={theme} text={text} features={highlightedFeatures(planFeatures(item, quote, index))} />
        </div>
        <div className="flex justify-end">
          <WorkspaceButton
            theme={theme}
            variant="danger"
            icon={<TrashIcon className="h-3.5 w-3.5" />}
            disabled={item.id == null}
            onClick={() => item.id != null && void onRemove(item.id)}
          >
            {text.remove}
          </WorkspaceButton>
        </div>
      </div>
    </article>
  );
}

function FeatureList({
  theme,
  text,
  features,
}: {
  theme: ThemeMode;
  text: CheckoutText;
  features: BillingPlanFeature[];
}) {
  const workspace = getWorkspaceStyles(theme);
  if (features.length === 0) return null;
  return (
    <div>
      <div className={clsx('mb-2 text-xs font-semibold uppercase', workspace.textMuted)}>{text.includedWithPlan}</div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {features.map(feature => (
          <li key={feature.featureKey} className={clsx('flex items-center gap-2 text-sm', workspace.textSecondary)}>
            <CheckIcon className="h-3.5 w-3.5 text-emerald-500" />
            <span>{featureLabel(feature)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
