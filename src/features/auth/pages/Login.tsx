import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import API_URLS from '@/config/apiConfig';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { AuthLayout } from '../components/AuthLayout';
import { EmailVerificationRequiredForm } from '../components/EmailVerificationRequiredForm';
import { LoginCodeForm } from '../components/LoginCodeForm';
import { LoginForm } from '../components/LoginForm';
import { PasswordResetForm } from '../components/PasswordResetForm';
import { useAuthAttempt } from '../hooks/useAuthAttempt';
import { useErrorFocus } from '../hooks/useErrorFocus';
import { useLoginCode } from '../hooks/useLoginCode';
import { usePasswordReset } from '../hooks/usePasswordReset';
import { useVerificationEmail } from '../hooks/useVerificationEmail';
import { authErrorMessage, authResponseError } from '../utils/authErrorMessage';
import { loginReturnPath } from '../utils/loginReturn';

/** Sign-in screen: password, then the emailed code; or email verification, or a password reset, instead. */
const Login = () => {
  const { t, locale } = useI18n();
  const { user, authStatus } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const returnPath = loginReturnPath(location.state);
  // One attempt for all steps: only one request runs at a time and leaving a step cancels its request.
  const attempt = useAuthAttempt(`${authStatus}:${user?.userId ?? ''}`);

  const [emailVerifiedNotice, setEmailVerifiedNotice] = useState(() =>
    Boolean((location.state as { emailVerified?: unknown } | null)?.emailVerified),
  );
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isCapsLockOn, setIsCapsLockOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const usernameInputRef = useRef<HTMLInputElement>(null);

  const loginCode = useLoginCode({
    attempt,
    credentials: { username, password },
    onSignedIn: () => {
      setPassword('');
      navigate(returnPath);
    },
  });
  const verificationEmail = useVerificationEmail({ attempt, username });
  const passwordReset = usePasswordReset({
    attempt,
    onOpen: () => {
      setLoading(false);
      setPassword('');
      setError('');
    },
  });

  const loginAlertRef = useErrorFocus(error);
  const codeAlertRef = useErrorFocus(loginCode.error);
  const resetAlertRef = useErrorFocus(passwordReset.error);
  const verificationAlertRef = useErrorFocus(verificationEmail.error);

  useEffect(() => {
    if (authStatus === 'authenticated' && user) {
      navigate(returnPath);
    }
  }, [authStatus, user, navigate, returnPath]);

  const clearError = () => {
    if (error) setError('');
  };
  /** Messages are stored as text; this keeps the one on screen in the current language. */
  const localized = (message: string) => authErrorMessage(locale, message, message);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setError('');
    if (!username.trim() || !password) {
      // Validate locally: an empty form is never worth a round trip (or a rate-limit hit).
      setError(t('authUi.usernameAndPasswordAreRequired'));
      usernameInputRef.current?.focus();
      return;
    }
    setEmailVerifiedNotice(false);
    await attempt.post({
      url: `${API_URLS.baseurl}/api/auth/login`,
      body: { username, password },
      withCredentials: true,
      setLoading,
      onAnswer: (response, data) => {
        if (response.ok && typeof data.tempToken === 'string' && data.tempToken) {
          loginCode.start(data.tempToken);
        } else if (data.message === 'EMAIL_NOT_VERIFIED') {
          verificationEmail.start();
        } else {
          setError(authResponseError(locale, response, data.message, t('authUi.usernameOrPasswordIsIncorrect')));
          usernameInputRef.current?.focus();
        }
      },
      onConnectionError: () => setError(t('authUi.couldNotConnectToTheServerPleaseTryAgain')),
    });
  };

  const isPasswordStep = !passwordReset.active && !loginCode.active && !verificationEmail.active;

  return (
    <AuthLayout>
      {isPasswordStep && (
        <LoginForm
          username={username}
          password={password}
          error={localized(error)}
          notice={emailVerifiedNotice ? t('authUi.yourEmailAddressIsVerifiedYouCanSignIn') : ''}
          isCapsLockOn={isCapsLockOn}
          showPassword={showPassword}
          loading={loading}
          usernameInputRef={usernameInputRef}
          errorRef={loginAlertRef}
          onUsernameChange={value => {
            setUsername(value);
            clearError();
          }}
          onPasswordChange={value => {
            setPassword(value);
            clearError();
          }}
          onSubmit={handleSubmit}
          onTogglePassword={() => setShowPassword(current => !current)}
          onCapsLockChange={setIsCapsLockOn}
          onForgotPassword={passwordReset.open}
        />
      )}

      {!passwordReset.active && verificationEmail.active && (
        <EmailVerificationRequiredForm
          username={username}
          error={localized(verificationEmail.error)}
          success={localized(verificationEmail.success)}
          loading={verificationEmail.loading}
          errorRef={verificationAlertRef}
          onBack={() => {
            verificationEmail.close();
            setPassword('');
          }}
          onSend={verificationEmail.send}
        />
      )}

      {!passwordReset.active && loginCode.active && (
        <LoginCodeForm
          username={username}
          code={loginCode.code}
          error={localized(loginCode.error)}
          resendCooldown={loginCode.resendCooldown}
          resendSuccess={localized(loginCode.resendSuccess)}
          loading={loginCode.loading}
          resendLoading={loginCode.resendLoading}
          errorRef={codeAlertRef}
          onBack={() => {
            loginCode.close();
            setPassword('');
          }}
          onChange={loginCode.changeCode}
          onSubmit={event => {
            event.preventDefault();
            void loginCode.verify();
          }}
          onResend={loginCode.resend}
        />
      )}

      {passwordReset.active && (
        <PasswordResetForm
          reset={{
            ...passwordReset,
            error: localized(passwordReset.error),
            success: localized(passwordReset.success),
          }}
          alertRef={resetAlertRef}
        />
      )}
    </AuthLayout>
  );
};

export default Login;
