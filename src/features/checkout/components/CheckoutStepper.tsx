import clsx from 'clsx';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { CheckoutStep } from '../types';
import type { CheckoutStepStatus } from '../utils/checkoutState';
import { panelClass, type ThemeMode } from '../utils/checkoutStyles';
import type { CheckoutText } from '../utils/checkoutText';
import { CheckIcon } from './CheckoutIcons';

export function CheckoutStepper({
  theme,
  text,
  statuses,
  onStepChange,
}: {
  theme: ThemeMode;
  text: CheckoutText;
  statuses: Record<CheckoutStep, CheckoutStepStatus>;
  onStepChange: (step: CheckoutStep) => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const steps: Array<{ key: CheckoutStep; label: string }> = [
    { key: 'cart', label: text.cart },
    { key: 'billing', label: text.billingInfo },
    { key: 'payment', label: text.payment },
    { key: 'review', label: text.review },
  ];
  return (
    <nav
      className={clsx('flex gap-1 overflow-x-auto rounded-xl border p-1', panelClass(theme), workspace.border)}
      aria-label={text.checkoutSteps}
    >
      {steps.map((item, index) => {
        const status = statuses[item.key];
        const locked = status === 'locked';
        return (
          <button
            key={item.key}
            type="button"
            disabled={locked}
            aria-disabled={locked}
            onClick={() => onStepChange(item.key)}
            className={clsx(
              'flex min-w-fit items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45',
              stepButtonClass(theme, status),
            )}
          >
            <span
              className={clsx(
                'inline-flex h-5 w-5 items-center justify-center rounded-md border text-[11px]',
                stepMarkerClass(theme, status),
              )}
            >
              {status === 'completed' ? <CheckIcon className="h-3 w-3" /> : index + 1}
            </span>
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}

function stepButtonClass(theme: ThemeMode, status: CheckoutStepStatus) {
  if (status === 'active') return theme === 'dark' ? 'bg-slate-100 text-slate-950' : 'bg-slate-900 text-white';
  if (status === 'locked') return theme === 'dark' ? 'text-slate-600' : 'text-slate-400';
  return getWorkspaceStyles(theme).buttonGhost;
}

function stepMarkerClass(theme: ThemeMode, status: CheckoutStepStatus) {
  if (status === 'completed') return 'border-emerald-500 bg-emerald-500 text-white';
  if (status === 'active') return 'border-transparent bg-white/15';
  return getWorkspaceStyles(theme).border;
}
