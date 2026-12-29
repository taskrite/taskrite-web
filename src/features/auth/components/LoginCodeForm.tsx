import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { isFieldError } from '../utils/rateLimitMessage';
import { authClassNames, AuthSecurityNotice, InlineAlert, OtpInput, ShieldIcon, Spinner } from './AuthComponents';
import { AuthPageHeader } from './AuthLayout';

export const LoginCodeForm = ({
  username,
  code,
  error,
  resendCooldown,
  resendSuccess,
  loading,
  resendLoading,
  errorRef,
  onBack,
  onChange,
  onSubmit,
  onResend,
}: {
  username: string;
  code: string;
  error: string;
  resendCooldown: number;
  resendSuccess: string;
  loading: boolean;
  resendLoading: boolean;
  errorRef: React.RefObject<HTMLDivElement | null>;
  onBack: () => void;
  onChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onResend: () => void;
}) => {
  const { t: authT } = useI18n();
  return (
    <form onSubmit={onSubmit} aria-busy={loading || resendLoading} className="auth-fade-in flex w-full flex-col gap-5">
      <AuthPageHeader
        title={authT('authUi.verifyYourIdentity')}
        description={authT('authUi.checkEmailForAuthCode')}
        onBack={onBack}
      />
      <AuthSecurityNotice />

      <div className="auth-account-summary">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-sm font-bold text-white">
          {username.charAt(0).toUpperCase() || 'T'}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{username}</p>
          <p className="text-xs text-slate-300">{authT('authUi.verificationForThisAccount')}</p>
        </div>
      </div>

      <div>
        <label htmlFor="login-otp" className={`${authClassNames.label} mb-2`}>
          {authT('authUi.verificationCode')}{' '}
        </label>
        <OtpInput
          id="login-otp"
          readOnly={loading || resendLoading}
          value={code}
          onChange={onChange}
          invalid={isFieldError(error)}
          describedBy={error ? 'otp-error' : 'otp-help'}
          autoFocus
        />
        {error ? (
          <InlineAlert id="otp-error" ref={errorRef} className="mt-3">
            {error}
          </InlineAlert>
        ) : (
          <p id="otp-help" className="mt-2 text-center text-xs text-slate-300">
            {authT('authUi.enterThe6DigitCodeToContinue')}{' '}
          </p>
        )}
      </div>

      {resendSuccess && !error && (
        <InlineAlert tone="success" className="min-h-0">
          {resendSuccess}
        </InlineAlert>
      )}

      <button type="submit" disabled={loading || resendLoading || code.length !== 6} className={authClassNames.button}>
        {loading ? (
          <>
            <Spinner label={authT('authUi.verifying')} />
            {authT('authUi.verifyingAlternate')}{' '}
          </>
        ) : (
          <>
            <ShieldIcon className="h-4 w-4" />
            {authT('authUi.completeSignIn')}{' '}
          </>
        )}
      </button>

      <div className="text-center text-xs text-slate-300">
        {resendCooldown > 0 ? (
          <span className="tabular-nums">
            {authT('authUi.youCanRequestANewCodeIn')} {resendCooldown} {authT('authUi.seconds')}
          </span>
        ) : (
          <button
            type="button"
            onClick={onResend}
            disabled={loading || resendLoading}
            className={authClassNames.secondaryButton}
          >
            {resendLoading ? (
              <>
                <Spinner label={authT('authUi.sendingANewCode')} />
                {authT('authUi.sending')}{' '}
              </>
            ) : (
              authT('authUi.sendANewCode')
            )}
          </button>
        )}
      </div>
    </form>
  );
};
