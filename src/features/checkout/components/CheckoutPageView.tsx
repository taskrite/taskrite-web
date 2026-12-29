import React from 'react';
import clsx from 'clsx';
import { useNavigate } from 'react-router-dom';
import { EnterpriseMetaPill, EnterprisePageFrame } from '@/components/layout/EnterpriseShell';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useCheckoutFlow } from '../hooks/useCheckoutFlow';
import type {
  BillingProfile,
  BillingProfilePayload,
  CheckoutCart,
  CheckoutOrder,
  CheckoutQuote,
  CreateOrderPayload,
  EntityId,
  PaymentProvider,
} from '../types';
import type { CheckoutBlocker, CheckoutLoadErrors } from '../utils/checkoutState';
import { panelClass, type ThemeMode } from '../utils/checkoutStyles';
import { getCheckoutText, type CheckoutText } from '../utils/checkoutText';
import { BillingProfileEditor } from './BillingProfileEditor';
import { BillingStep } from './BillingStep';
import { CartStep } from './CartStep';
import { InlineAlert } from './CheckoutPrimitives';
import { CheckoutStepper } from './CheckoutStepper';
import { OrderCreated } from './OrderCreated';
import { OrderSummary } from './OrderSummary';
import { PaymentStep } from './PaymentStep';
import { ReviewStep } from './ReviewStep';

export function CheckoutPageView({
  theme,
  locale,
  cart,
  quote,
  billingProfiles,
  paymentProviders,
  isLoading,
  isSaving,
  error,
  loadErrors,
  onRefresh,
  onSaveProfile,
  onDeleteProfile,
  onSetDefaultProfile,
  onRemoveItem,
  onCreateOrder,
}: {
  theme: ThemeMode;
  locale: string;
  cart: CheckoutCart | null;
  quote: CheckoutQuote | null;
  billingProfiles: BillingProfile[];
  paymentProviders: PaymentProvider[];
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  loadErrors?: CheckoutLoadErrors;
  onRefresh: () => void;
  onSaveProfile: (payload: BillingProfilePayload, id?: EntityId) => Promise<BillingProfile>;
  onDeleteProfile: (id: EntityId) => Promise<void>;
  onSetDefaultProfile: (id: EntityId) => Promise<void>;
  onRemoveItem: (itemId: EntityId) => Promise<void>;
  onCreateOrder: (payload: CreateOrderPayload) => Promise<CheckoutOrder>;
}) {
  const text = getCheckoutText(locale);
  const workspace = getWorkspaceStyles(theme);
  const navigate = useNavigate();
  const flow = useCheckoutFlow({ cart, quote, billingProfiles, paymentProviders, loadErrors });
  const { step, validation, currency } = flow;
  // An open editor without a profile creates a new one.
  const [profileEditor, setProfileEditor] = React.useState<{ profile: BillingProfile | null } | null>(null);
  const [order, setOrder] = React.useState<CheckoutOrder | null>(null);
  const noProviderConfigured = !paymentProviders.some(provider => provider.isEnabled && provider.isConfigured);
  const canContinue = validation.canContinueFrom(step);
  const submitLabel = noProviderConfigured ? text.createPendingOrder : text.preparePayment;
  const returnToBilling = () => navigate('/crm/billing');

  const submitOrder = async () => {
    if (!flow.selectedProfileId || !validation.reviewValid) return;
    const idempotencyKey =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
    const created = await onCreateOrder({
      cartId: cart?.id ?? null,
      billingProfileId: flow.selectedProfileId,
      providerCode: flow.selectedProviderCode,
      idempotencyKey,
    });
    setOrder(created);
  };

  return (
    <EnterprisePageFrame
      theme={theme}
      title={text.title}
      description={text.description}
      breadcrumb={['TaskRite', text.billing, text.checkout]}
      meta={
        <>
          <EnterpriseMetaPill theme={theme}>{text.authoritativeQuote}</EnterpriseMetaPill>
          {currency ? <EnterpriseMetaPill theme={theme}>{currency}</EnterpriseMetaPill> : null}
        </>
      }
      actions={
        <WorkspaceButton theme={theme} variant="secondary" onClick={onRefresh} disabled={isLoading}>
          {text.refresh}
        </WorkspaceButton>
      }
      className="px-4 py-4 sm:px-6 lg:px-8"
      contentClassName="mx-auto mt-6 max-w-[1360px]"
      headerClassName="mx-auto max-w-[1360px]"
    >
      {error ? <InlineAlert theme={theme} message={error} /> : null}
      {quote?.changed ? <InlineAlert theme={theme} tone="warning" message={text.quoteChanged} /> : null}

      {isLoading ? (
        <CheckoutSkeleton theme={theme} />
      ) : order ? (
        <OrderCreated theme={theme} text={text} order={order} onBackToBilling={returnToBilling} />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 space-y-5">
            <CheckoutStepper
              theme={theme}
              text={text}
              statuses={validation.stepStatuses}
              onStepChange={flow.goToStep}
            />
            <section className={clsx('rounded-xl border', panelClass(theme), workspace.border)}>
              {step === 'cart' ? (
                <CartStep
                  theme={theme}
                  locale={locale}
                  text={text}
                  cart={cart}
                  quote={quote}
                  onRemoveItem={onRemoveItem}
                  onReturnToBilling={returnToBilling}
                />
              ) : null}
              {step === 'billing' ? (
                <BillingStep
                  theme={theme}
                  text={text}
                  profiles={billingProfiles}
                  selectedProfileId={flow.selectedProfileId}
                  isSaving={isSaving}
                  onSelect={flow.selectProfile}
                  onCreate={() => setProfileEditor({ profile: null })}
                  onEdit={profile => setProfileEditor({ profile })}
                  onDelete={onDeleteProfile}
                  onDefault={onSetDefaultProfile}
                />
              ) : null}
              {step === 'payment' ? (
                <PaymentStep
                  theme={theme}
                  text={text}
                  providers={paymentProviders}
                  currency={currency}
                  selectedProviderCode={flow.selectedProviderCode}
                  onSelect={flow.selectProvider}
                />
              ) : null}
              {step === 'review' ? (
                <ReviewStep
                  theme={theme}
                  locale={locale}
                  text={text}
                  quote={quote}
                  profile={flow.selectedProfile}
                  provider={flow.selectedProvider}
                  noProvider={noProviderConfigured}
                  onEditBilling={() => flow.goToStep('billing')}
                />
              ) : null}
            </section>
            {!canContinue && validation.blocker ? (
              <div
                className={clsx(
                  'rounded-lg border px-4 py-3 text-sm',
                  workspace.border,
                  theme === 'dark' ? 'bg-slate-950/35 text-slate-300' : 'bg-slate-50 text-slate-700',
                )}
              >
                {blockerMessage(validation.blocker, text)}
              </div>
            ) : null}
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <WorkspaceButton
                theme={theme}
                variant="secondary"
                onClick={step === 'cart' ? returnToBilling : flow.goToPreviousStep}
              >
                {step === 'cart' ? text.returnToBilling : text.back}
              </WorkspaceButton>
              {step === 'review' ? (
                <WorkspaceButton
                  theme={theme}
                  variant="primary"
                  size="large"
                  disabled={!validation.reviewValid || isSaving}
                  onClick={() => void submitOrder()}
                >
                  {isSaving ? text.preparing : submitLabel}
                </WorkspaceButton>
              ) : (
                <WorkspaceButton
                  theme={theme}
                  variant="primary"
                  size="large"
                  disabled={!canContinue || isSaving}
                  onClick={flow.goToNextStep}
                >
                  {text.continue}
                </WorkspaceButton>
              )}
            </div>
          </div>
          <OrderSummary theme={theme} locale={locale} text={text} cart={cart} quote={quote} />
        </div>
      )}

      {profileEditor ? (
        <BillingProfileEditor
          theme={theme}
          text={text}
          profile={profileEditor.profile}
          isSaving={isSaving}
          onClose={() => setProfileEditor(null)}
          onSave={async (payload, id) => {
            const saved = await onSaveProfile(payload, id);
            if (saved.id != null) flow.selectProfile(saved.id);
            setProfileEditor(null);
          }}
        />
      ) : null}
    </EnterprisePageFrame>
  );
}

function blockerMessage(blocker: CheckoutBlocker, text: CheckoutText) {
  const stepMessages = {
    cart: text.cartStepBlocked,
    billing: text.billingStepBlocked,
    payment: text.paymentStepBlocked,
  };
  return blocker.message ?? stepMessages[blocker.step];
}

function CheckoutSkeleton({ theme }: { theme: ThemeMode }) {
  const block = clsx('animate-pulse rounded-xl border', panelClass(theme), getWorkspaceStyles(theme).border);
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className={clsx(block, 'h-[520px]')} />
      <div className={clsx(block, 'h-96')} />
    </div>
  );
}
