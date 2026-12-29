import React from 'react';

interface EnterpriseStateProps {
  variant: 'loading' | 'error' | 'empty';
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  compact?: boolean;
  /** Full-page states (route guards) are the page's main heading; inline states stay an h3. */
  headingLevel?: 1 | 3;
}

const EnterpriseState: React.FC<EnterpriseStateProps> = ({
  variant,
  title,
  description,
  icon,
  actions,
  compact = false,
  headingLevel = 3,
}) => {
  const Heading = headingLevel === 1 ? 'h1' : 'h3';
  const containerClass = 'rounded-xl';
  const paddingClass = compact ? 'p-6 sm:p-8' : 'p-8 sm:p-10';
  const iconShellClass = compact ? 'h-12 w-12 rounded-lg' : 'h-14 w-14 rounded-lg';
  const accessibilityRole = variant === 'error' ? 'alert' : variant === 'loading' ? 'status' : undefined;

  const defaultIcon =
    variant === 'loading' ? (
      <svg className={`h-8 w-8 animate-spin text-slate-400`} fill="none" viewBox="0 0 24 24">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
      </svg>
    ) : variant === 'error' ? (
      <svg className="h-8 w-8 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"
        />
      </svg>
    ) : (
      <svg
        className={`h-8 w-8 text-tr-text-tertiary`}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M4 7a2 2 0 012-2h12a2 2 0 012 2v10a2 2 0 01-2 2H6a2 2 0 01-2-2V7z"
        />
        <path strokeLinecap="round" strokeLinejoin="round" d="M8 11h8M8 15h5" />
      </svg>
    );

  return (
    <div
      role={accessibilityRole}
      aria-live={variant === 'loading' ? 'polite' : variant === 'error' ? 'assertive' : undefined}
      className={`${containerClass} border text-center ${paddingClass} border-tr-border bg-tr-surface`}
    >
      <div
        className={`mx-auto mb-5 flex items-center justify-center border ${iconShellClass} border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800`}
      >
        {icon || defaultIcon}
      </div>
      {title && <Heading className={`text-base font-semibold text-tr-text-primary`}>{title}</Heading>}
      {description && <p className={`mx-auto mt-2 max-w-md text-sm leading-6 text-tr-text-tertiary`}>{description}</p>}
      {actions && <div className="mt-5 flex flex-wrap items-center justify-center gap-3">{actions}</div>}
    </div>
  );
};

export default EnterpriseState;
