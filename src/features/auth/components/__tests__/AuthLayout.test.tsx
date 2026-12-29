import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { AuthLayout, AuthPageHeader, AuthSecondaryNavigation, AuthFormField } from '../AuthLayout';
import { AuthStepIndicator, PasswordInput } from '../AuthComponents';
import { LanguageProvider } from '@/context/LanguageContext';
import { ThemeProvider } from '@/context/ThemeContext';

beforeEach(() => {
  localStorage.clear();
  document.cookie = 'preferredLanguage=;max-age=0;path=/';
});
afterEach(() => document.documentElement.classList.remove('dark'));

function Fixture() {
  const [value, setValue] = React.useState('');
  const [visible, setVisible] = React.useState(false);
  return (
    <AuthLayout>
      <form onSubmit={event => event.preventDefault()}>
        <AuthPageHeader title="Fixture" description="Synthetic form" />
        <label htmlFor="fixture-password">Password</label>
        <PasswordInput
          id="fixture-password"
          name="password"
          value={value}
          onChange={event => setValue(event.target.value)}
          autoComplete="current-password"
          placeholder=""
          showPassword={visible}
          onToggle={() => setVisible(!visible)}
        />
        <button type="submit">Continue</button>
        <AuthSecondaryNavigation detail="Invitation guidance">
          <a href="/register">Create workspace</a>
        </AuthSecondaryNavigation>
      </form>
    </AuthLayout>
  );
}

test('shared form surface contains its secondary navigation', () => {
  const view = render(
    <LanguageProvider initialLocale="en">
      <ThemeProvider>
        <Fixture />
      </ThemeProvider>
    </LanguageProvider>,
  );
  const card = view.container.querySelector('.auth-form-card')!;
  expect(within(card as HTMLElement).getByRole('heading', { level: 1, name: 'Fixture' })).toBeInTheDocument();
  expect(within(card as HTMLElement).getByRole('link', { name: 'Create workspace' })).toHaveAttribute(
    'href',
    '/register',
  );
  expect(within(card as HTMLElement).getByText('Invitation guidance')).toBeInTheDocument();
});

test.each(['en', 'tr'] as const)(
  '%s theme and language controls preserve typed credentials and password visibility',
  locale => {
    render(
      <LanguageProvider initialLocale={locale}>
        <ThemeProvider>
          <Fixture />
        </ThemeProvider>
      </LanguageProvider>,
    );
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'SyntheticOnly123!' } });
    fireEvent.click(screen.getByRole('button', { name: locale === 'en' ? 'Show password' : 'Şifreyi göster' }));
    fireEvent.click(
      screen.getByRole('button', { name: locale === 'en' ? 'Use dark appearance' : 'Koyu görünüme geç' }),
    );
    fireEvent.click(screen.getByRole('button', { name: locale === 'en' ? 'Türkçe' : 'English' }));
    expect(screen.getByLabelText('Password')).toHaveValue('SyntheticOnly123!');
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'current-password');
    expect(document.querySelector('.auth-page')).toHaveAttribute('data-auth-theme', 'dark');
  },
);

test.each([1, 2, 3] as const)(
  'step %s distinguishes completed, active and pending stages without navigation controls',
  step => {
    render(
      <LanguageProvider initialLocale="en">
        <AuthStepIndicator currentStep={step} />
      </LanguageProvider>,
    );
    const stages = within(screen.getByRole('list', { name: 'Password reset steps' })).getAllByRole('listitem');
    expect(stages).toHaveLength(3);
    stages.forEach((stage, index) => {
      expect(stage).toHaveAttribute('data-complete', String(index + 1 < step));
      if (index + 1 === step) expect(stage).toHaveAttribute('aria-current', 'step');
      else expect(stage).not.toHaveAttribute('aria-current');
      expect(stage.querySelector('.auth-step-marker')).toHaveAttribute('aria-hidden', 'true');
    });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  },
);

test('shared field retains visible required label, autofill and invalid feedback relationship', () => {
  render(
    <LanguageProvider initialLocale="en">
      <AuthFormField
        id="fixture-email"
        label="Email"
        type="email"
        autoComplete="email"
        required
        aria-invalid="true"
        aria-describedby="fixture-error"
      />
      <p id="fixture-error" role="alert">
        Synthetic validation
      </p>
    </LanguageProvider>,
  );
  const input = screen.getByLabelText(/Email/);
  expect(input).toHaveAttribute('aria-required', 'true');
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(input).toHaveAccessibleDescription('Synthetic validation');
  expect(input).toHaveAttribute('autocomplete', 'email');
});
