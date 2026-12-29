import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { PasswordReset } from '../hooks/usePasswordReset';
import { isFieldError } from '../utils/rateLimitMessage';
import { authClassNames, AuthStepIndicator, InlineAlert, OtpInput, PasswordInput, Spinner } from './AuthComponents';
import { AuthPageHeader } from './AuthLayout';

const STEP_DESCRIPTION_KEYS = {
  1: 'authUi.weWillSendAVerificationCodeToYourEmailAddress',
  2: 'authUi.checkEmailForAuthCode',
  3: 'authUi.setYourNewPassword',
} as const;

type StepProps = {
  /** `error` and `success` arrive translated to the current language. */
  reset: PasswordReset;
  alertRef: React.RefObject<HTMLDivElement | null>;
};

const submitWith = (action: () => Promise<void>) => (event: React.FormEvent) => {
  event.preventDefault();
  void action();
};

export const PasswordResetForm = ({ reset, alertRef }: StepProps) => {
  const { t: authT } = useI18n();
  const { step, completed, success, close } = reset;
  return (
    <div className="auth-fade-in flex w-full flex-col gap-5">
      <AuthPageHeader
        title={authT('authUi.resetYourPassword')}
        description={authT(STEP_DESCRIPTION_KEYS[step])}
        onBack={close}
      />
      <AuthStepIndicator currentStep={step} />
      {step === 1 && <EmailStep reset={reset} alertRef={alertRef} />}
      {step === 2 && <CodeStep reset={reset} alertRef={alertRef} />}
      {completed && <InlineAlert tone="success">{success}</InlineAlert>}
      {step === 3 && !completed && <NewPasswordStep reset={reset} alertRef={alertRef} />}
    </div>
  );
};

const EmailStep = ({ reset, alertRef }: StepProps) => {
  const { t: authT } = useI18n();
  const { email, loading, error, success, resendCooldown, changeEmail, sendCode } = reset;
  return (
    <form onSubmit={submitWith(sendCode)} aria-busy={loading} className="flex flex-col gap-4">
      <div>
        <label htmlFor="forgot-email" className={`${authClassNames.label} mb-2`}>
          {authT('authUi.emailAddress')}{' '}
        </label>
        <input
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder={authT('authUi.emailPlaceholder')}
          value={email}
          onChange={event => changeEmail(event.target.value)}
          aria-invalid={isFieldError(error) || undefined}
          aria-describedby={error ? 'forgot-error' : undefined}
          className={authClassNames.input}
          autoFocus
        />
      </div>
      <FormAlerts error={error} success={success} errorRef={alertRef} />
      {resendCooldown > 0 && (
        <p>
          {authT('authUi.youCanRequestANewCodeIn')} {resendCooldown} {authT('authUi.seconds')}
        </p>
      )}
      <button type="submit" disabled={loading || resendCooldown > 0} className={authClassNames.button}>
        {loading ? (
          <>
            <Spinner label={authT('authUi.sendingCode')} />
            {authT('authUi.sending')}{' '}
          </>
        ) : (
          authT('authUi.sendCode')
        )}
      </button>
    </form>
  );
};

const CodeStep = ({ reset, alertRef }: StepProps) => {
  const { t: authT } = useI18n();
  const { email, code, loading, error, success, resendCooldown, changeCode, verifyCode, sendCode, tryAnotherEmail } =
    reset;
  return (
    <form onSubmit={submitWith(verifyCode)} aria-busy={loading} className="flex flex-col gap-4">
      <FormAlerts error={error} success={success} errorRef={alertRef} />
      <div>
        <label htmlFor="forgot-otp" className={`${authClassNames.label} mb-2`}>
          {authT('authUi.verificationCode')}{' '}
        </label>
        <OtpInput
          id="forgot-otp"
          readOnly={loading}
          value={code}
          onChange={changeCode}
          invalid={isFieldError(error)}
          describedBy={error ? 'forgot-error' : 'forgot-code-help'}
          autoFocus
        />
        <p id="forgot-code-help" className="mt-2 text-center text-xs text-slate-300">
          {authT('authUi.recoveryRequestAddress')} <span className="text-slate-200">{email}</span>.
        </p>
      </div>
      <button type="submit" disabled={loading || code.length !== 6} className={authClassNames.button}>
        {loading ? (
          <>
            <Spinner label={authT('authUi.verifyingCode')} />
            {authT('authUi.verifyingAlternate')}{' '}
          </>
        ) : (
          authT('authUi.verifyCode')
        )}
      </button>
      <div className="auth-resend">
        {resendCooldown > 0 ? (
          <p className="text-center text-xs auth-muted">
            {authT('authUi.youCanRequestANewCodeIn')} <span className="tabular-nums">{resendCooldown}</span>{' '}
            {authT('authUi.seconds')}
          </p>
        ) : (
          <button
            type="button"
            className={authClassNames.secondaryButton}
            disabled={loading}
            onClick={() => void sendCode()}
          >
            {authT('authUi.resendVerificationCode')}
          </button>
        )}
      </div>
      <button type="button" onClick={tryAnotherEmail} className={authClassNames.secondaryButton}>
        {authT('authUi.tryADifferentEmail')}{' '}
      </button>
    </form>
  );
};

const NewPasswordStep = ({ reset, alertRef }: StepProps) => {
  const { t: authT } = useI18n();
  const {
    newPassword,
    confirmPassword,
    showNewPassword,
    showConfirmPassword,
    loading,
    error,
    success,
    changeNewPassword,
    changeConfirmPassword,
    toggleNewPassword,
    toggleConfirmPassword,
    savePassword,
  } = reset;
  return (
    <form onSubmit={submitWith(savePassword)} aria-busy={loading} className="flex flex-col gap-4">
      <div>
        <label htmlFor="new-password" className={`${authClassNames.label} mb-2`}>
          {authT('authUi.newPassword')}{' '}
        </label>
        <PasswordInput
          id="new-password"
          name="newPassword"
          value={newPassword}
          onChange={event => changeNewPassword(event.target.value)}
          placeholder={authT('authUi.enterYourNewPassword')}
          autoComplete="new-password"
          readOnly={loading}
          showPassword={showNewPassword}
          onToggle={toggleNewPassword}
          invalid={isFieldError(error)}
          describedBy={error ? 'forgot-password-help forgot-error' : 'forgot-password-help'}
          autoFocus
        />
        <p id="forgot-password-help" className="auth-muted text-sm">
          {authT('authUi.atLeast8Characters')}
        </p>
      </div>
      <div>
        <label htmlFor="confirm-password" className={`${authClassNames.label} mb-2`}>
          {authT('authUi.confirmPassword')}{' '}
        </label>
        <PasswordInput
          id="confirm-password"
          name="confirmPassword"
          value={confirmPassword}
          onChange={event => changeConfirmPassword(event.target.value)}
          placeholder={authT('authUi.enterYourPasswordAgain')}
          autoComplete="new-password"
          readOnly={loading}
          showPassword={showConfirmPassword}
          onToggle={toggleConfirmPassword}
          invalid={isFieldError(error)}
          describedBy={error ? 'forgot-error' : undefined}
        />
      </div>
      {newPassword && <PasswordStrength password={newPassword} />}
      <FormAlerts error={error} success={success} errorRef={alertRef} />
      <button type="submit" disabled={loading} className={authClassNames.button}>
        {loading ? (
          <>
            <Spinner label={authT('authUi.updatingPassword')} />
            {authT('authUi.updating')}{' '}
          </>
        ) : (
          authT('authUi.updatePassword')
        )}
      </button>
    </form>
  );
};

const FormAlerts = ({
  error,
  success,
  errorRef,
}: {
  error: string;
  success: string;
  errorRef: React.RefObject<HTMLDivElement | null>;
}) => (
  <div className="auth-feedback-space">
    {error && (
      <InlineAlert id="forgot-error" ref={errorRef}>
        {error}
      </InlineAlert>
    )}
    {!error && success && (
      <InlineAlert tone="success" className="min-h-0">
        {success}
      </InlineAlert>
    )}
  </div>
);

const strengthOf = (password: string) => {
  if (password.length >= 12) return { labelKey: 'authUi.strong', bar: 'bg-emerald-500', text: 'text-emerald-300' };
  if (password.length >= 8) return { labelKey: 'authUi.medium', bar: 'bg-amber-500', text: 'text-amber-300' };
  return { labelKey: 'authUi.weak', bar: 'bg-red-500', text: 'text-red-300' };
};

const PasswordStrength = ({ password }: { password: string }) => {
  const { t: authT } = useI18n();
  const { labelKey, bar, text } = strengthOf(password);
  return (
    <div className="flex items-center gap-2" aria-live="polite">
      {[1, 2, 3, 4].map(item => (
        <div
          key={item}
          className={`h-1 flex-1 rounded-full transition-colors duration-200 ${password.length >= item * 3 ? bar : 'bg-slate-600/50'}`}
        />
      ))}
      <span className={`ml-1 text-xs font-medium ${text}`}>{authT(labelKey)}</span>
    </div>
  );
};
