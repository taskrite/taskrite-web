import { useEffect, useRef, useState } from 'react';
import API_URLS from '@/config/apiConfig';
import { useAuth } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { authResponseError } from '../utils/authErrorMessage';
import { retryAfterSeconds } from '../utils/rateLimitMessage';
import type { AuthAttempt } from './useAuthAttempt';
import { RESEND_COOLDOWN_SECONDS, useCooldown } from './useCooldown';

const COMPLETE_CODE = /^\d{6}$/;

/** Second sign-in step: the code sent by email. `tempToken` proves that the password was accepted. */
export function useLoginCode({
  attempt,
  credentials,
  onSignedIn,
}: {
  attempt: AuthAttempt;
  /** Asking for another code repeats the password sign-in. */
  credentials: { username: string; password: string };
  onSignedIn: () => void;
}) {
  const { t, locale } = useI18n();
  const { loginWithSession } = useAuth();
  const [active, setActive] = useState(false);
  const [tempToken, setTempToken] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [resendCooldown, setResendCooldown] = useCooldown();
  const [resendSuccess, setResendSuccess] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const onConnectionError = () => setError(t('authUi.couldNotConnectToTheServerPleaseTryAgain'));

  const start = (nextTempToken: string) => {
    setTempToken(nextTempToken);
    setActive(true);
    setResendCooldown(RESEND_COOLDOWN_SECONDS);
  };

  const close = () => {
    attempt.cancel();
    setResendLoading(false);
    setActive(false);
    setCode('');
    setTempToken('');
    setError('');
    setLoading(false);
    setResendCooldown(0);
    setResendSuccess('');
  };

  const changeCode = (value: string) => {
    setCode(value);
    if (error) setError('');
    if (resendSuccess) setResendSuccess('');
  };

  const verify = async () => {
    if (loading || resendLoading || !tempToken || !COMPLETE_CODE.test(code)) return;
    setError('');
    await attempt.post({
      url: `${API_URLS.baseurl}/api/auth/verify-login-otp`,
      body: { tempToken, code: code.trim() },
      withCredentials: true,
      setLoading,
      onAnswer: (response, data) => {
        if (response.ok && typeof data.accessToken === 'string' && data.accessToken) {
          setTempToken('');
          setCode('');
          loginWithSession({ accessToken: data.accessToken, name: data.name, email: data.email });
          onSignedIn();
        } else {
          const fallback = t('authUi.theVerificationCodeIsInvalidOrHasExpired');
          setError(authResponseError(locale, response, data.message, fallback));
        }
      },
      onConnectionError,
    });
  };

  const resend = async () => {
    if (loading || resendLoading || resendCooldown > 0) return;
    setError('');
    setResendSuccess('');
    await attempt.post({
      url: `${API_URLS.baseurl}/api/auth/login`,
      body: { username: credentials.username, password: credentials.password },
      withCredentials: true,
      setLoading: setResendLoading,
      onAnswer: (response, data) => {
        if (response.ok && typeof data.tempToken === 'string' && data.tempToken) {
          setTempToken(data.tempToken);
          setCode('');
          setResendCooldown(RESEND_COOLDOWN_SECONDS);
          setResendSuccess(t('authUi.authCodeRequestAccepted'));
        } else {
          if (response.status === 429) setResendCooldown(retryAfterSeconds(response, data.message));
          const fallback = t('authUi.theCodeCouldNotBeSentPleaseTryAgain');
          setError(authResponseError(locale, response, data.message, fallback));
        }
      },
      onConnectionError,
    });
  };

  // Submit as soon as the sixth digit is typed or a full code is pasted. Each complete code is sent once: after a
  // failure the person edits the code (or presses Verify) instead of the same code being retried in a loop.
  const autoSubmittedCode = useRef('');
  const verifyRef = useRef(verify);
  verifyRef.current = verify;
  useEffect(() => {
    if (!active || !COMPLETE_CODE.test(code)) {
      autoSubmittedCode.current = '';
      return;
    }
    if (loading || resendLoading || autoSubmittedCode.current === code) return;
    autoSubmittedCode.current = code;
    void verifyRef.current();
  }, [code, loading, resendLoading, active]);

  return {
    active,
    code,
    loading,
    error,
    resendCooldown,
    resendSuccess,
    resendLoading,
    start,
    close,
    changeCode,
    verify,
    resend,
  };
}
