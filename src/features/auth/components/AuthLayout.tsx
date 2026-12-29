import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useOptionalTheme } from '@/context/ThemeContext';
import { AuthLocaleSwitch } from './AuthLocaleSwitch';
import lightLogo from '@/assets/images/taskritelogo-light.png';
import darkLogo from '@/assets/images/taskritelogo-dark.png';
import './auth.css';

function storedTheme(): 'light' | 'dark' {
  try {
    return localStorage.getItem('theme') === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function AuthLayout({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  const context = useOptionalTheme();
  const [fallback, setFallback] = React.useState(storedTheme);
  const theme = context?.theme ?? fallback;
  const { t } = useI18n();
  const toggle = () => {
    if (context) context.toggleTheme();
    else {
      const next = theme === 'dark' ? 'light' : 'dark';
      setFallback(next);
      try {
        localStorage.setItem('theme', next);
      } catch {
        /* non-critical; safe to ignore */
      }
    }
  };
  return (
    <div className="auth-page" data-auth-theme={theme}>
      <AuthBrandPanel />
      <div className="auth-form-panel">
        <header className="auth-toolbar">
          <img className="auth-mobile-logo" src={theme === 'dark' ? lightLogo : darkLogo} alt="TaskRite" />
          <div className="auth-preferences">
            <button
              type="button"
              className="auth-theme-toggle"
              onClick={toggle}
              aria-label={t(theme === 'dark' ? 'authUi.useLightAppearance' : 'authUi.useDarkAppearance')}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                {theme === 'dark' ? (
                  <>
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
                  </>
                ) : (
                  <path d="M20.5 14A8.5 8.5 0 0110 3.5 8.5 8.5 0 1020.5 14z" />
                )}
              </svg>
            </button>
            <AuthLocaleSwitch />
          </div>
        </header>
        <main className={`auth-form-main${wide ? ' auth-form-main--wide' : ''}`}>
          <AuthFormCard>{children}</AuthFormCard>
        </main>
      </div>
    </div>
  );
}

function AuthFormCard({ children }: { children: React.ReactNode }) {
  return (
    <section className="auth-form-card">
      <div className="auth-form-content">{children}</div>
    </section>
  );
}

export function AuthSecondaryNavigation({ children, detail }: { children: React.ReactNode; detail?: React.ReactNode }) {
  return (
    <div className="auth-secondary-navigation">
      <div>{children}</div>
      {detail && <p className="auth-navigation-detail">{detail}</p>}
    </div>
  );
}

function AuthBrandPanel() {
  const { t } = useI18n();
  return (
    <aside className="auth-brand" aria-label="TaskRite">
      <img className="auth-brand-logo" src={lightLogo} alt="TaskRite" />
      <div className="auth-brand-content">
        <p className="auth-brand-eyebrow">{t('authUi.oneWorkspace')}</p>
        <h2>{t('authUi.brandHeadline')}</h2>
        <p className="auth-brand-description">{t('authUi.brandDescription')}</p>
        <div className="auth-preview" aria-hidden="true">
          <div className="auth-preview-toolbar">
            <span className="auth-preview-mark">T</span>
            <span>{t('authUi.previewWorkspace')}</span>
            <span className="auth-preview-menu">•••</span>
          </div>
          <div className="auth-preview-title">
            <span>{t('authUi.previewBoard')}</span>
            <span className="auth-preview-avatars">
              <i />
              <i />
              <i />
            </span>
          </div>
          <div className="auth-preview-board">
            {['previewPlan', 'previewBuild', 'previewDeliver'].map((key, column) => (
              <div className="auth-preview-column" key={key}>
                <div className="auth-preview-column-label">
                  <i />
                  {t(`authUi.${key}`)}
                </div>
                {Array.from({ length: column === 1 ? 2 : 3 }, (_, index) => (
                  <div className="auth-preview-task" key={index}>
                    <span className={`auth-preview-tag auth-preview-tag--${(column + index) % 3}`} />
                    <span className="auth-preview-line" />
                    <span className="auth-preview-line auth-preview-line--short" />
                    <div className="auth-preview-task-meta">
                      <span />
                      <i />
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
        <p className="auth-preview-caption">{t('authUi.illustrativePreview')}</p>
      </div>
      <p className="auth-brand-signature">{t('authUi.brandSignature')}</p>
    </aside>
  );
}

export function AuthPageHeader({
  title,
  description,
  onBack,
}: {
  title: string;
  description: string;
  onBack?: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="auth-page-header">
      {onBack && (
        <button className="auth-back" type="button" onClick={onBack} aria-label={t('authUi.backToSignIn')}>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden="true"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
      )}
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </div>
  );
}

export function AuthFormField({
  label,
  required,
  error,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  const { t } = useI18n();
  const errorId = error && props.id ? `${props.id}-error` : undefined;
  return (
    <div className="auth-field">
      <label htmlFor={props.id}>
        {label}
        {required && (
          <span className="auth-required" aria-label={t('authUi.requiredField')}>
            {' '}
            *
          </span>
        )}
      </label>
      <input
        {...props}
        name={props.name ?? props.id}
        aria-required={required || undefined}
        aria-invalid={error ? true : props['aria-invalid']}
        aria-describedby={[props['aria-describedby'], errorId].filter(Boolean).join(' ') || undefined}
        className={`auth-input ${props.className ?? ''}`}
      />
      {error && (
        <p id={errorId} className="auth-field-error">
          {error}
        </p>
      )}
    </div>
  );
}
