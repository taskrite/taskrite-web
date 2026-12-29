import { AuthLayout, AuthPageHeader } from '../components/AuthLayout';
import { InlineAlert, Spinner, authClassNames } from '../components/AuthComponents';
import { useI18n } from '@/context/LanguageContext';
import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import API_URLS from '@/config/apiConfig';

const VerifyEmail = () => {
  const { t: authT } = useI18n();

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const navigateRef = React.useRef(navigate);
  navigateRef.current = navigate;
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');
  const token = searchParams.get('token')?.trim();
  const request = React.useRef<{ token: string; result: Promise<string> } | null>(null);

  useEffect(() => {
    let current = true;
    let redirect: number | undefined;
    if (!token) {
      setStatus('error');
      setMessage('authUi.invalidVerificationLink');
      return;
    }

    setStatus('loading');
    const verified = 'authUi.yourEmailAddressIsVerifiedYouCanSignIn';
    if (request.current?.token !== token) {
      const result = fetch(`${API_URLS.verifyEmail}?token=${encodeURIComponent(token)}`, { method: 'GET' })
        .then(async response => {
          const data = await response.json();
          if (response.ok && data.success === true) return verified;
          if (response.status === 429) return 'authUi.authRateLimited';
          if (response.status >= 500) return 'authUi.authServiceUnavailable';
          return 'authUi.emailVerificationFailedTheLinkMayBeInvalidOrExpired';
        })
        .catch(() => 'authUi.somethingWentWrongPleaseTryAgainAlternate');
      request.current = { token, result };
    }
    const active = request.current;
    void active.result.then(result => {
      if (!current) return;
      setMessage(result);
      setStatus(result === verified ? 'success' : 'error');
      if (result === verified)
        redirect = window.setTimeout(
          () => navigateRef.current('/login', { replace: true, state: { emailVerified: true } }),
          3000,
        );
    });
    return () => {
      current = false;
      window.clearTimeout(redirect);
    };
  }, [token]);

  return (
    <AuthLayout>
      <div className="auth-flow">
        <AuthPageHeader
          title={authT('authUi.emailVerification')}
          description={authT('authUi.verifyYourEmailAddressToFinishSettingUpYourAccount')}
        />
        {status === 'loading' ? (
          <div className="auth-security-note" role="status">
            <Spinner />
            <span>{authT('authUi.verifyingYourEmailAddress')}</span>
          </div>
        ) : (
          <InlineAlert tone={status === 'success' ? 'success' : 'error'}>{message ? authT(message) : ''}</InlineAlert>
        )}
        {status === 'success' && <p className="text-sm text-slate-300">{authT('authUi.redirectingToSignIn')}</p>}
        {status !== 'loading' && (
          <button
            type="button"
            className={authClassNames.button}
            onClick={() =>
              navigate('/login', status === 'success' ? { replace: true, state: { emailVerified: true } } : undefined)
            }
          >
            {authT('authUi.backToSignIn')}
          </button>
        )}
      </div>
    </AuthLayout>
  );
};
export default VerifyEmail;
