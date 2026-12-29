import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider } from '@/context/LanguageContext';
import { authErrorMessage } from '../../utils/authErrorMessage';
import { AuthStepIndicator, PasswordInput, AuthSecurityNotice, Spinner } from '../AuthComponents';
import { AuthLocaleSwitch } from '../AuthLocaleSwitch';
import en from '@/i18n/locales/en';
import tr from '@/i18n/locales/tr';
test('auth locale keys are complete and reviewed technical errors fail closed', () => {
  expect(Object.keys(en.authUi).sort()).toEqual(Object.keys(tr.authUi).sort());
  expect(authErrorMessage('tr', 'Kullanıcı adı veya şifre hatalı.', 'fallback')).toBe(
    'Kullanıcı adı veya şifre hatalı.',
  );
  expect(authErrorMessage('en', 'SqlException connection string synthetic', 'Safe error')).toBe('Safe error');
  expect(authErrorMessage('tr', '<script>synthetic</script>', 'Güvenli hata')).toBe('Güvenli hata');
});
test('public locale switch updates shared OTP/recovery, loading, password help and security text', () => {
  document.cookie = 'preferredLanguage=;max-age=0;path=/';
  render(
    <LanguageProvider initialLocale="en">
      <AuthLocaleSwitch />
      <AuthStepIndicator currentStep={2} />
      <Spinner />
      <AuthSecurityNotice />
      <PasswordInput
        id="pwd"
        name="password"
        value=""
        onChange={() => {}}
        placeholder=""
        autoComplete="new-password"
        showPassword={false}
        onToggle={() => {}}
      />
    </LanguageProvider>,
  );
  expect(screen.getByText('Secure session verification')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Türkçe' }));
  expect(screen.getByText('Güvenli oturum doğrulaması')).toBeInTheDocument();
  expect(screen.getByText('Yükleniyor')).toBeInTheDocument();
  expect(screen.getByLabelText('Şifreyi göster')).toBeInTheDocument();
  expect(screen.getByLabelText('Şifre sıfırlama adımları')).toBeInTheDocument();
  document.cookie = 'preferredLanguage=;max-age=0;path=/';
});
