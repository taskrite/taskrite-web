import { useI18n } from '@/context/LanguageContext';
import React from 'react';

export const authClassNames = {
  card: 'auth-form-card',
  input: 'auth-input',
  label: 'auth-label',
  button: 'auth-button',
  secondaryButton: 'auth-secondary-button',
  backButton: 'auth-back-button',
  muted: 'auth-muted',
};

export const Spinner = ({ label }: { label?: string }) => {
  const { t: authT } = useI18n();
  return (
    <>
      <span className="auth-spinner h-4 w-4 rounded-full animate-spin" aria-hidden="true" />
      <span className="sr-only">{label || authT('authUi.loading')}</span>
    </>
  );
};

type AlertTone = 'error' | 'success' | 'warning';

export const InlineAlert = React.forwardRef<
  HTMLDivElement,
  {
    id?: string;
    tone?: AlertTone;
    children: React.ReactNode;
    className?: string;
  }
>(({ id, tone = 'error', children, className = '' }, ref) => (
  <div
    id={id}
    ref={ref}
    role={tone === 'error' ? 'alert' : 'status'}
    aria-live="polite"
    tabIndex={tone === 'error' ? -1 : undefined}
    data-tone={tone}
    className={`auth-feedback ${className}`}
  >
    <div className="flex items-start gap-2">
      {tone === 'success' ? (
        <CheckIcon className="mt-0.5 h-4 w-4 flex-shrink-0" />
      ) : (
        <AlertIcon className="mt-0.5 h-4 w-4 flex-shrink-0" />
      )}
      <span>{children}</span>
    </div>
  </div>
));

InlineAlert.displayName = 'InlineAlert';

export const AuthSecurityNotice = () => {
  const { t } = useI18n();
  return (
    <div className="auth-security-note">
      <LockIcon className="h-4 w-4 flex-shrink-0" />
      <span>{t('authUi.secureSessionVerification')}</span>
    </div>
  );
};

export const PasswordInput = ({
  id,
  name,
  value,
  onChange,
  placeholder,
  autoComplete,
  showPassword,
  onToggle,
  onKeyUp,
  onKeyDown,
  describedBy,
  invalid,
  autoFocus,
  required,
  readOnly,
}: {
  id: string;
  name: string;
  value: string;
  onChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder: string;
  autoComplete: string;
  showPassword: boolean;
  onToggle: () => void;
  onKeyUp?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  describedBy?: string;
  invalid?: boolean;
  autoFocus?: boolean;
  required?: boolean;
  readOnly?: boolean;
}) => {
  const { t: authT } = useI18n();
  return (
    <div className="auth-password">
      <input
        id={id}
        name={name}
        type={showPassword ? 'text' : 'password'}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        onKeyUp={onKeyUp}
        onKeyDown={onKeyDown}
        autoComplete={autoComplete}
        aria-invalid={invalid || undefined}
        aria-required={required || undefined}
        aria-describedby={describedBy}
        autoFocus={autoFocus}
        readOnly={readOnly}
        className={`${authClassNames.input} pr-12`}
      />
      <button
        type="button"
        onClick={onToggle}
        aria-label={showPassword ? authT('authUi.hidePassword') : authT('authUi.showPassword')}
        aria-pressed={showPassword}
        className="auth-password-toggle"
      >
        {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
      </button>
    </div>
  );
};

export const OtpInput = ({
  id,
  value,
  onChange,
  describedBy,
  invalid,
  autoFocus,
  readOnly,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  describedBy?: string;
  invalid?: boolean;
  autoFocus?: boolean;
  readOnly?: boolean;
}) => {
  const [caret, setCaret] = React.useState(0);
  const cells = Array.from({ length: 6 }, (_, index) => value[index] || '');

  return (
    <div className="auth-otp" aria-invalid={invalid || undefined}>
      <input
        id={id}
        name={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        value={value}
        onSelect={event => setCaret(event.currentTarget.selectionStart ?? 0)}
        onChange={event => onChange(event.target.value.replace(/\D/g, '').slice(0, 6))}
        onPaste={event => {
          event.preventDefault();
          if (readOnly) return;
          onChange(event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6));
        }}
        readOnly={readOnly}
        maxLength={6}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        autoFocus={autoFocus}
        className="absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
      />
      <div className="auth-otp-cells" aria-hidden="true">
        {cells.map((cell, index) => (
          <div key={index} data-filled={!!cell} data-active={index === Math.min(caret, value.length, 5)}>
            {cell}
          </div>
        ))}
      </div>
    </div>
  );
};

export const AuthStepIndicator = ({ currentStep }: { currentStep: 1 | 2 | 3 }) => {
  const { t } = useI18n();
  const steps = ['email', 'verify', 'newPassword'];
  return (
    <ol className="auth-steps" aria-label={t('authUi.passwordResetSteps')}>
      {steps.map((key, index) => (
        <li
          key={key}
          className="auth-step"
          aria-current={currentStep === index + 1 ? 'step' : undefined}
          data-complete={currentStep > index + 1}
        >
          <span className="auth-step-marker" aria-hidden="true">
            <span className="auth-step-number">
              {currentStep > index + 1 ? <CheckIcon className="h-3 w-3" /> : index + 1}
            </span>
          </span>
          <span className="auth-step-label">{t(`authUi.${key}`)}</span>
        </li>
      ))}
    </ol>
  );
};

const AlertIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
    <path
      fillRule="evenodd"
      d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
      clipRule="evenodd"
    />
  </svg>
);

const CheckIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
  </svg>
);

const LockIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2h-1V9a5 5 0 00-10 0v2H6a2 2 0 00-2 2v6a2 2 0 002 2z"
    />
  </svg>
);

export const ShieldIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
    />
  </svg>
);

const EyeIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
    />
  </svg>
);

const EyeOffIcon = ({ className }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
    />
  </svg>
);

export const RequiredMark = () => {
  const { locale } = useI18n();
  return (
    <span className="ml-1 text-red-400" aria-label={locale === 'tr' ? 'zorunlu' : 'required'}>
      *
    </span>
  );
};
