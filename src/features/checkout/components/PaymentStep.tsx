import clsx from 'clsx';
import { EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { PaymentProvider } from '../types';
import { providerSupportsCurrency } from '../utils/checkoutState';
import { optionBorderClass, type ThemeMode } from '../utils/checkoutStyles';
import type { CheckoutText } from '../utils/checkoutText';
import { ShieldIcon } from './CheckoutIcons';
import { EmptyPanel, SectionTitle } from './CheckoutPrimitives';

export function PaymentStep({
  theme,
  text,
  providers,
  currency,
  selectedProviderCode,
  onSelect,
}: {
  theme: ThemeMode;
  text: CheckoutText;
  providers: PaymentProvider[];
  currency?: string | null;
  selectedProviderCode: string | null;
  onSelect: (code: string | null) => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const sorted = [...providers].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  if (!providers.some(provider => providerSupportsCurrency(provider, currency))) {
    return (
      <EmptyPanel
        theme={theme}
        icon={<ShieldIcon className="h-5 w-5" />}
        title={text.noProviders}
        description={text.noProvidersDescription}
      />
    );
  }
  return (
    <div className="p-5 sm:p-6">
      <SectionTitle theme={theme} title={text.paymentProvider} description={text.paymentProviderDescription} />
      <div className="mt-5 grid gap-3 lg:grid-cols-2">
        {sorted.map(provider => {
          const disabled = !providerSupportsCurrency(provider, currency);
          const selected = provider.code === selectedProviderCode;
          const availability = providerAvailability(text, { disabled, selected });
          return (
            <button
              key={provider.code}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(provider.code)}
              className={clsx(
                'rounded-lg border p-4 text-left transition disabled:cursor-not-allowed disabled:opacity-60',
                optionBorderClass(theme, selected),
                theme === 'dark' ? 'bg-slate-950/35 hover:bg-slate-950/55' : 'bg-white hover:bg-slate-50',
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className={clsx('text-sm font-semibold', workspace.textPrimary)}>{provider.displayName}</div>
                  <p className={clsx('mt-1 text-xs leading-5', workspace.textSecondary)}>
                    {provider.description || text.providerManaged}
                  </p>
                </div>
                <EnterpriseStatusBadge theme={theme} tone={availability.tone}>
                  {availability.label}
                </EnterpriseStatusBadge>
              </div>
              <div className={clsx('mt-3 text-xs', workspace.textMuted)}>
                {(provider.supportedPaymentMethods ?? []).join(', ') || text.paymentMethodsPending} ·{' '}
                {(provider.supportedCurrencies ?? []).join(', ') || text.currencyManaged}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function providerAvailability(text: CheckoutText, { disabled, selected }: { disabled: boolean; selected: boolean }) {
  if (disabled) return { tone: 'warning', label: text.unavailable } as const;
  if (selected) return { tone: 'info', label: text.selected } as const;
  return { tone: 'success', label: text.available } as const;
}
