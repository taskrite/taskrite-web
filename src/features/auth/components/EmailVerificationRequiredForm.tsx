import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { authClassNames, InlineAlert, ShieldIcon, Spinner } from './AuthComponents';
import { AuthPageHeader } from './AuthLayout';

export const EmailVerificationRequiredForm = ({
  username,
  error,
  success,
  loading,
  errorRef,
  onBack,
  onSend,
}: {
  username: string;
  error: string;
  success: string;
  loading: boolean;
  errorRef: React.RefObject<HTMLDivElement | null>;
  onBack: () => void;
  onSend: () => void;
}) => {
  const { t: authT } = useI18n();
  return (
    <div className="auth-fade-in flex w-full flex-col gap-5">
      <AuthPageHeader
        title={authT('authUi.verifyYourAccount')}
        description={authT('authUi.youNeedToVerifyYourEmailAddressBeforeTheOtp')}
        onBack={onBack}
      />

      <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-amber-400/15 text-amber-200">
            <ShieldIcon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-amber-100">{authT('authUi.emailVerificationPending')}</p>
            <p className="mt-1 text-sm leading-6 text-amber-50/80">
              {authT('authUi.youCanRequestAVerificationEmailFor')}{' '}
              <span className="font-semibold text-amber-50">{username}</span>
              {authT('authUi.anExistingUnexpiredLinkMayBeReused')}{' '}
            </p>
          </div>
        </div>
      </div>

      <div className="auth-feedback-space">
        {error && (
          <InlineAlert id="email-verification-error" ref={errorRef}>
            {error}
          </InlineAlert>
        )}
        {!error && success && (
          <InlineAlert tone="success" className="min-h-0">
            {success}
          </InlineAlert>
        )}
      </div>

      <button type="button" onClick={onSend} disabled={loading} className={authClassNames.button}>
        {loading ? (
          <>
            <Spinner label={authT('authUi.sendingVerificationLink')} />
            {authT('authUi.sending')}{' '}
          </>
        ) : (
          authT('authUi.sendVerificationLink')
        )}
      </button>

      <p className="text-center text-xs leading-5 text-slate-300">
        {authT('authUi.requestingAnotherEmailDoesNotExtendAnExistingLinkS')}{' '}
      </p>
    </div>
  );
};
