import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { LanguageProvider, useI18n } from '../LanguageContext';

function Controls() {
  const { locale, setLocale } = useI18n();
  return (
    <>
      <output>{locale}</output>
      <button onClick={() => setLocale('tr')}>Turkish</button>
      <button onClick={() => setLocale('en')}>English</button>
    </>
  );
}
afterEach(() => {
  document.cookie = 'preferredLanguage=;max-age=0;path=/';
  document.documentElement.lang = 'en';
});
test('saved Turkish preference sets document language before layout; runtime switching keeps the same provider state', () => {
  document.cookie = 'preferredLanguage=tr;path=/';
  const view = render(
    <LanguageProvider>
      <Controls />
    </LanguageProvider>,
  );
  expect(document.documentElement.lang).toBe('tr');
  expect(screen.getByRole('status')).toHaveTextContent('tr');
  fireEvent.click(screen.getByText('English'));
  expect(document.documentElement.lang).toBe('en');
  expect(document.cookie).toContain('preferredLanguage=en');
  fireEvent.click(screen.getByText('Turkish'));
  expect(document.documentElement.lang).toBe('tr');
  view.rerender(
    <LanguageProvider>
      <Controls />
      <section>New route subtree</section>
    </LanguageProvider>,
  );
  expect(document.documentElement.lang).toBe('tr');
  expect(screen.getByRole('status')).toHaveTextContent('tr');
});
test('initial English locale is reflected in the document without changing the preference', () => {
  render(
    <LanguageProvider initialLocale="en">
      <Controls />
    </LanguageProvider>,
  );
  expect(document.documentElement.lang).toBe('en');
  expect(document.cookie).not.toContain('preferredLanguage=');
});
