import React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
export type ButtonSize = 'compact' | 'default' | 'touch';

export function enterpriseButtonClassName(
  variant: ButtonVariant = 'secondary',
  size: ButtonSize = 'default',
  theme: string = 'light',
) {
  const base =
    'tr-enterprise-button inline-flex shrink-0 items-center justify-center gap-2 border text-sm font-semibold transition-colors active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:active:translate-y-0';
  const dimensions = {
    compact: 'tr-button-compact min-h-8 px-3 py-1.5 text-xs',
    default: 'tr-button-default min-h-10 px-4 py-2',
    touch: 'tr-button-touch min-h-11 min-w-11 px-4 py-2.5',
  };
  const variants = {
    primary: 'tr-button-primary border-blue-600 bg-blue-600 text-white hover:bg-blue-700 disabled:hover:bg-blue-600',
    destructive:
      'tr-button-destructive border-red-600 bg-red-600 text-white hover:bg-red-700 disabled:hover:bg-red-600',
    secondary: `tr-button-secondary ${theme === 'dark' ? 'border-slate-600 bg-slate-900 text-slate-200 hover:bg-slate-800' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`,
    ghost: `tr-button-ghost ${theme === 'dark' ? 'border-transparent text-slate-300 hover:bg-slate-800' : 'border-transparent text-slate-600 hover:bg-slate-100'}`,
  };
  return `${base} ${dimensions[size]} ${variants[variant]}`;
}

type Props = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  theme?: string;
  busy?: boolean;
  onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void | Promise<void>;
};

export const EnterpriseButton = React.forwardRef<HTMLButtonElement, Props>(function EnterpriseButton(
  {
    variant = 'secondary',
    size = 'default',
    theme = 'light',
    busy = false,
    disabled,
    children,
    className = '',
    onClick,
    type = 'button',
    ...props
  },
  ref,
) {
  const locked = React.useRef(false);
  const [pending, setPending] = React.useState(false);
  const blocked = busy || pending || disabled;
  return (
    <button
      {...props}
      ref={ref}
      type={type}
      disabled={blocked}
      aria-busy={busy || pending || undefined}
      className={`${enterpriseButtonClassName(variant, size, theme)} ${className}`}
      onClick={async event => {
        if (blocked || locked.current) {
          event.preventDefault();
          return;
        }
        if (!onClick) return;
        locked.current = true;
        try {
          const result = onClick(event);
          if (result && typeof result.then === 'function') {
            setPending(true);
            await result;
          }
        } finally {
          locked.current = false;
          setPending(false);
        }
      }}
    >
      {(busy || pending) && (
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
        />
      )}
      {children}
    </button>
  );
});
