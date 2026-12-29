import { useEffect, useRef, useState } from 'react';
import API_URLS from '@/config/apiConfig';
import { useI18n } from '@/context/LanguageContext';
import { authResponseError } from '../utils/authErrorMessage';
import { retryAfterSeconds } from '../utils/rateLimitMessage';
import type { AuthAttempt } from './useAuthAttempt';
import { RESEND_COOLDOWN_SECONDS, useCooldown } from './useCooldown';

/** How long the "password updated" message stays before the sign-in form returns. */
const RETURN_TO_LOGIN_MS = 2000;
const MIN_PASSWORD_LENGTH = 8;

/** Forgotten password: request a code by email (1), verify it (2), choose a new password (3). */
export function usePasswordReset({ attempt, onOpen }: { attempt: AuthAttempt; onOpen: () => void }) {
  const { t, locale } = useI18n();
  const [active, setActive] = useState(false);
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [completed, setCompleted] = useState(false);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  // The cooldown belongs to one address and survives closing the form; another address may be tried at once.
  const [cooldownEmail, setCooldownEmail] = useState('');
  const [cooldown, setCooldown] = useCooldown();
  const resendCooldown = email.trim().toLowerCase() === cooldownEmail ? cooldown : 0;
  const closeTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  const onConnectionError = () => setError(t('authUi.couldNotConnectToTheServerPleaseTryAgain'));
  const clearMessages = () => {
    setError('');
    setSuccess('');
  };
  /** Typing in a field clears the previous error. */
  const editing = (setValue: (value: string) => void) => (value: string) => {
    setValue(value);
    if (error) setError('');
  };

  const open = () => {
    attempt.cancel();
    setActive(true);
    setStep(1);
    onOpen();
  };

  const close = () => {
    attempt.cancel();
    window.clearTimeout(closeTimer.current);
    setCompleted(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setActive(false);
    setStep(1);
    setEmail('');
    setCode('');
    setNewPassword('');
    setConfirmPassword('');
    clearMessages();
    setResetToken('');
    setLoading(false);
  };

  const changeEmail = (value: string) => {
    if (loading) {
      attempt.cancel();
      setLoading(false);
    }
    editing(setEmail)(value);
  };

  const tryAnotherEmail = () => {
    attempt.cancel();
    setLoading(false);
    setCode('');
    setResetToken('');
    setStep(1);
    clearMessages();
  };

  const sendCode = async () => {
    if (loading || resendCooldown) return;
    clearMessages();
    if (!/^[^\s@]+@[^\s@]+$/.test(email.trim())) {
      setError(t(email.trim() ? 'authUi.invalidAuthEmail' : 'authUi.pleaseEnterYourEmailAddress'));
      return;
    }
    const startCooldown = (seconds: number) => {
      setCooldownEmail(email.trim().toLowerCase());
      setCooldown(seconds);
    };
    await attempt.post({
      url: `${API_URLS.baseurl}/api/forgotpassword/send-code`,
      body: { email: email.trim() },
      setLoading,
      onAnswer: (response, data) => {
        if (response.ok) {
          setStep(2);
          setCode('');
          startCooldown(RESEND_COOLDOWN_SECONDS);
          setSuccess(t('authUi.ifThisEmailExistsInOurSystemAVerificationCode'));
        } else {
          if (response.status === 429) startCooldown(retryAfterSeconds(response, data.message));
          setError(authResponseError(locale, response, data.message, t('authUi.somethingWentWrongPleaseTryAgain')));
        }
      },
      onConnectionError,
    });
  };

  const verifyCode = async () => {
    if (loading) return;
    clearMessages();
    if (code.trim().length !== 6) {
      setError(t('authUi.pleaseEnterThe6DigitVerificationCode'));
      return;
    }
    await attempt.post({
      url: `${API_URLS.baseurl}/api/forgotpassword/verify-code`,
      body: { email: email.trim(), code: code.trim() },
      setLoading,
      onAnswer: (response, data) => {
        if (response.ok && typeof data.resetToken === 'string' && data.resetToken) {
          setResetToken(data.resetToken);
          setCode('');
          setStep(3);
        } else {
          setError(authResponseError(locale, response, data.message, t('authUi.theCodeIsInvalidOrHasExpired')));
        }
      },
      onConnectionError,
    });
  };

  const newPasswordProblem = () => {
    if (!newPassword.trim() || !confirmPassword.trim()) return 'authUi.pleaseFillInAllFields';
    if (newPassword.length < MIN_PASSWORD_LENGTH) return 'authUi.passwordMustBeAtLeast8Characters';
    if (newPassword !== confirmPassword) return 'authUi.passwordsDoNotMatch';
    return null;
  };

  const savePassword = async () => {
    if (loading) return;
    clearMessages();
    if (completed || !resetToken) return;
    const problem = newPasswordProblem();
    if (problem) {
      setError(t(problem));
      return;
    }
    await attempt.post({
      url: `${API_URLS.baseurl}/api/forgotpassword/reset-password`,
      body: { email: email.trim(), resetToken, newPassword, confirmPassword },
      setLoading,
      onAnswer: (response, data) => {
        if (response.ok && data.success === true) {
          setSuccess(t('authUi.yourPasswordHasBeenUpdated'));
          setCompleted(true);
          setCode('');
          setResetToken('');
          setNewPassword('');
          setConfirmPassword('');
          closeTimer.current = window.setTimeout(close, RETURN_TO_LOGIN_MS);
        } else {
          setError(authResponseError(locale, response, data.message, t('authUi.passwordCouldNotBeUpdated')));
        }
      },
      onConnectionError,
    });
  };

  return {
    active,
    step,
    completed,
    email,
    code,
    newPassword,
    confirmPassword,
    showNewPassword,
    showConfirmPassword,
    loading,
    error,
    success,
    resendCooldown,
    open,
    close,
    changeEmail,
    changeCode: editing(setCode),
    changeNewPassword: editing(setNewPassword),
    changeConfirmPassword: editing(setConfirmPassword),
    toggleNewPassword: () => setShowNewPassword(shown => !shown),
    toggleConfirmPassword: () => setShowConfirmPassword(shown => !shown),
    tryAnotherEmail,
    sendCode,
    verifyCode,
    savePassword,
  };
}

export type PasswordReset = ReturnType<typeof usePasswordReset>;
