import { AuthLayout, AuthPageHeader, AuthFormField as Field, AuthSecondaryNavigation } from '../components/AuthLayout';
import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useI18n } from '@/context/LanguageContext';
import { getRegistrationCopy, registrationErrorMessage, localizeRegistrationFeedback } from '../utils/registrationCopy';
import { rateLimitMessage, rateLimitSeconds } from '../utils/rateLimitMessage';
import { emailDeliveryMessage } from '../utils/emailDeliveryMessage';
import API_URLS from '@/config/apiConfig';
import { InlineAlert, PasswordInput, RequiredMark, Spinner, authClassNames } from '../components/AuthComponents';
import { useAuth } from '@/context/AuthContext';
import { isSaaSDeployment } from '@/config/deployment';
import { useAuthAttempt } from '../hooks/useAuthAttempt';

type RegisterForm = {
  workspaceName: string;
  name: string;
  surname: string;
  email: string;
  username: string;
  password: string;
};

type ErrorField = keyof RegisterForm;
const fieldId = (field: ErrorField) => (field === 'password' ? 'register-' + field : field);

const initialForm: RegisterForm = {
  workspaceName: '',
  name: '',
  surname: '',
  email: '',
  username: '',
  password: '',
};

function registrationErrorField(message: unknown): ErrorField | null {
  switch (message) {
    case 'This username is already in use.':
      return 'username';
    case 'This email address is already in use.':
      return 'email';
    case 'Account name is required.':
      return 'workspaceName';
    case 'Password must be at least 8 characters.':
      return 'password';
    default:
      return null;
  }
}

const REQUIRED_FIELDS = ['workspaceName', 'email', 'username', 'password'] as const;
const MIN_PASSWORD_LENGTH = 8;

function findProblems(form: RegisterForm, copy: ReturnType<typeof getRegistrationCopy>) {
  const problems: Partial<Record<ErrorField, string>> = {};
  for (const field of REQUIRED_FIELDS) {
    if (!form[field].trim()) problems[field] = copy.required;
  }
  if (!problems.email && !/^[^\s@]+@[^\s@]+$/.test(form.email)) problems.email = copy.invalidEmail;
  if (!problems.password && form.password.length < MIN_PASSWORD_LENGTH) problems.password = copy.password;
  return problems;
}

const isRecordId = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) > 0;

/** One point each for length, a capital letter, a digit and a symbol. */
const scorePassword = (password: string) =>
  [
    password.length >= MIN_PASSWORD_LENGTH,
    /[A-Z]/.test(password),
    /[0-9]/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;

const Register = () => {
  const { t: authT, locale } = useI18n();
  const { user, authStatus } = useAuth();
  const copy = getRegistrationCopy(locale);
  const navigate = useNavigate();
  const attempt = useAuthAttempt(`${authStatus}:${user?.userId ?? ''}`);
  const [form, setForm] = useState<RegisterForm>(initialForm);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [errorField, setErrorField] = useState<ErrorField | null>(null);
  // Client-side checks report every invalid field at once; server answers still name a single field.
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<ErrorField, string>>>({});
  const [success, setSuccess] = useState('');
  const [deliveryStatus, setDeliveryStatus] = useState<unknown>(undefined);
  const [completed, setCompleted] = useState(false);
  const [deliveryTone, setDeliveryTone] = useState<'success' | 'warning'>('success');
  const alertRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isSaaSDeployment) navigate('/login', { replace: true });
  }, [navigate]);

  useEffect(() => {
    if (authStatus === 'authenticated' && user) navigate('/');
  }, [authStatus, navigate, user]);

  useEffect(() => {
    if (!error) return;
    if (errorField) document.getElementById(fieldId(errorField))?.focus();
    else alertRef.current?.focus();
  }, [error, errorField]);

  const showError = (message: string, field: ErrorField | null = null) => {
    setError(message);
    setErrorField(field);
    if (!message) setFieldErrors({});
  };
  const fieldError = (field: ErrorField) =>
    fieldErrors[field] ?? (error && errorField === field ? localizeRegistrationFeedback(error, locale) : undefined);

  const updateField = (field: keyof RegisterForm) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm(current => ({ ...current, [field]: event.target.value }));
    if (fieldErrors[field]) {
      const rest = { ...fieldErrors };
      delete rest[field];
      setFieldErrors(rest);
      if (Object.keys(rest).length === 0) {
        setError('');
        setErrorField(null);
      }
    } else if (error && (!errorField || errorField === field)) showError('');
    if (success) setSuccess('');
  };

  const showCreatedAccount = (userId: number, productId: number, verificationDeliveryStatus: unknown) => {
    try {
      localStorage.setItem(`taskrite.onboarding.${userId}.${productId}`, 'open');
    } catch {
      /* non-critical; safe to ignore */
    }
    const feedback = emailDeliveryMessage('registration', verificationDeliveryStatus, locale);
    setSuccess(feedback.message);
    setDeliveryStatus(verificationDeliveryStatus);
    setDeliveryTone(feedback.tone === 'success' ? 'success' : 'warning');
    setForm(initialForm);
    setShowPassword(false);
    setCompleted(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading || completed) return;

    showError('');
    setSuccess('');

    const payload = {
      accountName: form.workspaceName.trim(),
      workspaceName: form.workspaceName.trim(),
      name: form.name.trim(),
      surname: form.surname.trim(),
      email: form.email.trim(),
      username: form.username.trim(),
      password: form.password,
    };
    const problems = findProblems(payload, copy);
    const firstInvalid = REQUIRED_FIELDS.find(field => problems[field]);
    if (firstInvalid) {
      setFieldErrors(problems);
      setError(problems[firstInvalid]!);
      setErrorField(firstInvalid);
      return;
    }

    await attempt.post({
      url: API_URLS.authRegister,
      body: payload,
      setLoading,
      onAnswer: (response, data) => {
        if (response.status === 429) {
          showError(rateLimitMessage(locale, rateLimitSeconds(response, data.message)));
        } else if (!response.ok) {
          showError(registrationErrorMessage(data.message, locale), registrationErrorField(data.message));
        } else if (!isRecordId(data.userId) || !isRecordId(data.productId)) {
          showError(copy.network);
        } else {
          showCreatedAccount(data.userId, data.productId, data.verificationDeliveryStatus);
        }
      },
      onConnectionError: () => showError(copy.network),
    });
  };

  return (
    <AuthLayout wide>
      <form noValidate aria-busy={loading} onSubmit={handleSubmit} className="auth-flow auth-register-form">
        <AuthPageHeader
          title={authT(completed ? 'authUi.workspaceCreated' : 'authUi.createYourWorkspace')}
          description={authT(completed ? 'authUi.registrationNextStep' : 'authUi.registrationIntroduction')}
        />

        {!completed && (
          <>
            <div className="auth-register-grid">
              <Field
                id="workspaceName"
                error={fieldError('workspaceName')}
                disabled={loading}
                label={authT('authUi.workspaceName')}
                required
                value={form.workspaceName}
                onChange={updateField('workspaceName')}
                placeholder={authT('authUi.productOrWorkspaceName')}
                autoComplete="organization"
              />
              <Field
                id="name"
                disabled={loading}
                label={authT('authUi.firstName')}
                value={form.name}
                onChange={updateField('name')}
                placeholder={authT('authUi.firstName')}
                autoComplete="given-name"
              />
              <Field
                id="surname"
                disabled={loading}
                label={authT('authUi.lastName')}
                value={form.surname}
                onChange={updateField('surname')}
                placeholder={authT('authUi.lastName')}
                autoComplete="family-name"
              />
              <Field
                id="email"
                error={fieldError('email')}
                disabled={loading}
                label={authT('authUi.email')}
                required
                value={form.email}
                onChange={updateField('email')}
                placeholder={authT('authUi.emailPlaceholder')}
                autoComplete="email"
                type="email"
              />
              <Field
                id="username"
                error={fieldError('username')}
                disabled={loading}
                label={authT('authUi.username')}
                required
                value={form.username}
                onChange={updateField('username')}
                placeholder={authT('authUi.username')}
                autoComplete="username"
              />
            </div>

            <div>
              <label htmlFor="register-password" className={`${authClassNames.label} mb-2`}>
                {authT('authUi.password')} <RequiredMark />
              </label>
              <PasswordInput
                id="register-password"
                name="password"
                value={form.password}
                onChange={updateField('password')}
                placeholder={authT('authUi.atLeast8Characters')}
                autoComplete="new-password"
                readOnly={loading}
                showPassword={showPassword}
                onToggle={() => setShowPassword(current => !current)}
                invalid={!!fieldError('password')}
                required
                describedBy={
                  fieldError('password') ? 'register-password-help register-password-error' : 'register-password-help'
                }
              />
              <p id="register-password-help" className="mt-2 text-xs text-slate-300">
                {authT('authUi.atLeast8Characters')}
              </p>
              {fieldError('password') && (
                <p id="register-password-error" className="auth-field-error">
                  {fieldError('password')}
                </p>
              )}
              {form.password && <PasswordMeter score={scorePassword(form.password)} />}
            </div>
          </>
        )}
        <div className="auth-feedback-space">
          {error && (
            <InlineAlert id="register-error" ref={alertRef}>
              {errorField ? authT('authUi.registrationReviewFields') : localizeRegistrationFeedback(error, locale)}
            </InlineAlert>
          )}
          {!error && success && (
            <InlineAlert tone={deliveryTone} className="min-h-0">
              {completed ? emailDeliveryMessage('registration', deliveryStatus, locale).message : success}
            </InlineAlert>
          )}
        </div>

        {completed && (
          <div className="space-y-2 text-sm text-slate-200">
            {deliveryTone !== 'success' && (
              <p>
                {locale === 'tr'
                  ? 'Hesabınızı yeniden oluşturmayın. Giriş yapın ve e-posta doğrulaması bekleniyor adımından doğrulama bağlantısı isteyin.'
                  : authT('authUi.doNotRegisterAgainSignInAndRequestAVerification')}
              </p>
            )}
            <Link to="/login" className="inline-block font-semibold text-blue-300 underline">
              {locale === 'tr' ? 'Girişe devam et' : authT('authUi.continueToSignIn')}
            </Link>
          </div>
        )}

        {!completed && (
          <button type="submit" disabled={loading || completed} className={authClassNames.button}>
            {loading ? (
              <>
                <Spinner label={copy.creatingLabel} />
                {copy.creating}
              </>
            ) : (
              authT('authUi.createWorkspace')
            )}
          </button>
        )}

        {!completed && (
          <AuthSecondaryNavigation detail={authT('authUi.invitationHint')}>
            {authT('authUi.alreadyHaveAnAccount')}{' '}
            <Link to="/login" className="font-semibold text-blue-300 hover:text-blue-200 hover:underline">
              {authT('authUi.signInAlternate')}{' '}
            </Link>
          </AuthSecondaryNavigation>
        )}
      </form>
    </AuthLayout>
  );
};

const passwordStrength = (score: number, copy: ReturnType<typeof getRegistrationCopy>) => {
  if (score >= 4) return { label: copy.strong, bar: 'bg-emerald-500', text: 'text-emerald-300' };
  if (score >= 2) return { label: copy.medium, bar: 'bg-amber-500', text: 'text-amber-300' };
  return { label: copy.weak, bar: 'bg-red-500', text: 'text-red-300' };
};

const PasswordMeter = ({ score }: { score: number }) => {
  const { locale } = useI18n();
  const copy = getRegistrationCopy(locale);
  const { label, bar, text } = passwordStrength(score, copy);
  return (
    <div className="mt-3 flex items-center gap-2" aria-live="polite">
      {[1, 2, 3, 4].map(item => (
        <div
          key={item}
          className={`h-1 flex-1 rounded-full transition-colors ${score >= item ? bar : 'bg-slate-600/50'}`}
        />
      ))}
      <span className={`ml-1 text-xs font-medium ${text}`}>{label}</span>
    </div>
  );
};

export default Register;
