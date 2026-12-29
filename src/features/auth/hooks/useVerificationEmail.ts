import { useState } from 'react';
import API_URLS from '@/config/apiConfig';
import { useI18n } from '@/context/LanguageContext';
import { authErrorMessage } from '../utils/authErrorMessage';
import { rateLimitMessage, rateLimitSeconds } from '../utils/rateLimitMessage';
import type { AuthAttempt } from './useAuthAttempt';

/** Shown instead of the code step while the account's email address is not verified. */
export function useVerificationEmail({ attempt, username }: { attempt: AuthAttempt; username: string }) {
  const { t, locale } = useI18n();
  const [active, setActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const start = () => {
    setActive(true);
    setError('');
    setSuccess('');
  };

  const close = () => {
    attempt.cancel();
    setActive(false);
    setLoading(false);
    setError('');
    setSuccess('');
  };

  const send = async () => {
    if (loading) return;
    setError('');
    setSuccess('');
    await attempt.post({
      url: API_URLS.resendVerification,
      body: { username: username.trim() },
      setLoading,
      onAnswer: (response, data) => {
        if (response.ok) {
          // Older API responses expose delivery failure in a successful request body.
          if (typeof data.message === 'string' && data.message.startsWith('Verification email failed.')) {
            setError(t('authUi.verificationDeliveryPendingFailure'));
          } else {
            const fallback = t('authUi.verificationRequestReceivedDeliveryHasNotBeenConfirmedRetryLater');
            setSuccess(authErrorMessage(locale, data.message, fallback));
          }
        } else if (response.status === 429) {
          // Asked again too soon: say how long to wait instead of a generic send failure.
          setError(rateLimitMessage(locale, rateLimitSeconds(response, data.message)));
        } else {
          const fallback = t('authUi.theVerificationLinkCouldNotBeSentPleaseTryAgain');
          setError(authErrorMessage(locale, data.message, fallback));
        }
      },
      onConnectionError: () => setError(t('authUi.couldNotConnectToTheServerPleaseTryAgain')),
    });
  };

  return { active, loading, error, success, start, close, send };
}
